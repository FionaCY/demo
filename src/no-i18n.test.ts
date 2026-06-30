import { readdirSync, readFileSync, statSync } from 'node:fs'
import { join, relative } from 'node:path'
import { describe, expect, it } from 'vitest'

const projectRoot = join(__dirname, '..')
const sourceRoot = join(projectRoot, 'src')
const forbiddenSourcePatterns = [/vue-i18n/, /useI18n\b/, /\$t\(/, /\.\/lib\/i18n/, /@\/lib\/i18n/]

function collectFiles(dir: string): string[] {
  return readdirSync(dir).flatMap((entry) => {
    const path = join(dir, entry)
    const stat = statSync(path)
    if (stat.isDirectory()) return collectFiles(path)
    if (/\.(ts|vue)$/.test(entry)) return [path]
    return []
  })
}

describe('i18n removal', () => {
  it('does not keep vue-i18n runtime references in source files', () => {
    const offenders = collectFiles(sourceRoot)
      .filter((file) => !file.endsWith('no-i18n.test.ts'))
      .flatMap((file) => {
        const content = readFileSync(file, 'utf8')
        return forbiddenSourcePatterns
          .filter((pattern) => pattern.test(content))
          .map((pattern) => `${relative(projectRoot, file)} matches ${pattern}`)
      })

    expect(offenders).toEqual([])
  })

  it('does not depend on vue-i18n', () => {
    const packageJson = readFileSync(join(projectRoot, 'package.json'), 'utf8')
    expect(packageJson).not.toContain('vue-i18n')
  })
})
