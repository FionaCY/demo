import type { PDFDocumentProxy } from 'pdfjs-dist'

/**
 * Single positioned text fragment from PDF.js text content.
 */
interface TextFragment {
  /** Baseline x in PDF user space */
  x: number
  /** Baseline y in PDF user space */
  y: number
  /** Fragment width */
  width: number
  /** Fragment height (line height proxy) */
  height: number
  /** Raw text */
  str: string
}

/**
 * Returns true if the content item carries extractable text (not marked-content only).
 */
function isTextItem(item: unknown): item is { str: string; transform: number[]; width: number; height: number } {
  if (typeof item !== 'object' || item === null) {
    return false
  }
  const record = item as Record<string, unknown>
  if (typeof record.str !== 'string' || record.str.length === 0) {
    return false
  }
  if (!Array.isArray(record.transform) || record.transform.length < 6) {
    return false
  }
  if (typeof record.width !== 'number' || typeof record.height !== 'number') {
    return false
  }
  return true
}

function toFragments(items: unknown[]): TextFragment[] {
  const out: TextFragment[] = []
  for (const item of items) {
    if (!isTextItem(item)) {
      continue
    }
    const x = Number(item.transform[4])
    const y = Number(item.transform[5])
    if (!Number.isFinite(x) || !Number.isFinite(y)) {
      continue
    }
    out.push({
      x,
      y,
      width: item.width,
      height: Math.max(item.height, 1),
      str: item.str,
    })
  }
  return out
}

function median(values: number[]): number {
  if (values.length === 0) {
    return 12
  }
  const sorted = [...values].sort((a: number, b: number) => a - b)
  const mid = Math.floor(sorted.length / 2)
  return sorted.length % 2 === 1
    ? sorted[mid]!
    : (sorted[mid - 1]! + sorted[mid]!) / 2
}

/**
 * Group fragments into lines using y-proximity, then sort each line by x.
 */
function clusterIntoLines(fragments: TextFragment[], yThreshold: number): TextFragment[][] {
  if (fragments.length === 0) {
    return []
  }
  const sorted = [...fragments].sort((a: TextFragment, b: TextFragment) => {
    if (b.y !== a.y) {
      return b.y - a.y
    }
    return a.x - b.x
  })
  const lines: TextFragment[][] = []
  let current: TextFragment[] = [sorted[0]!]
  let anchorY = sorted[0]!.y
  for (let i = 1; i < sorted.length; i++) {
    const frag = sorted[i]!
    if (Math.abs(frag.y - anchorY) <= yThreshold) {
      current.push(frag)
      anchorY = (anchorY * (current.length - 1) + frag.y) / current.length
    } else {
      lines.push(current)
      current = [frag]
      anchorY = frag.y
    }
  }
  lines.push(current)
  return lines
}

/**
 * Join fragments on one line into a string using horizontal gaps.
 */
function joinLineFragments(line: TextFragment[]): string {
  if (line.length === 0) {
    return ''
  }
  const sorted = [...line].sort((a: TextFragment, b: TextFragment) => a.x - b.x)
  let acc = sorted[0]!.str
  for (let i = 1; i < sorted.length; i++) {
    const prev = sorted[i - 1]!
    const cur = sorted[i]!
    const gap = cur.x - (prev.x + prev.width)
    const minGap = Math.max(0.25, prev.height * 0.06)
    const sep = gap > minGap ? ' ' : ''
    acc += sep + cur.str
  }
  return acc
}

/**
 * Average y for a line (reading order: higher y = higher on page in PDF coords).
 */
function lineAverageY(line: TextFragment[]): number {
  if (line.length === 0) {
    return 0
  }
  const sum = line.reduce((s, f) => s + f.y, 0)
  return sum / line.length
}

function lineMaxHeight(line: TextFragment[]): number {
  return line.reduce((m, f) => Math.max(m, f.height), 1)
}

/**
 * Build readable text from PDF.js text items: lines, then paragraphs from vertical gaps.
 */
function reconstructFromItems(items: unknown[]): string {
  const fragments = toFragments(items)
  if (fragments.length === 0) {
    return ''
  }
  const heights = fragments.map((f) => f.height)
  const medianH = median(heights)
  const yThreshold = Math.max(1.5, medianH * 0.35)
  const lineClusters = clusterIntoLines(fragments, yThreshold)
  const lineStrings = lineClusters.map((line) => joinLineFragments(line))
  const lineMeta = lineClusters.map((line, index) => ({
    y: lineAverageY(line),
    height: lineMaxHeight(line),
    text: lineStrings[index] ?? '',
  }))
  lineMeta.sort((a, b) => b.y - a.y)
  const lineHeights = lineMeta.map((l) => l.height)
  const medianLineH = median(lineHeights)
  const paragraphGap = medianLineH * 1.5
  const parts: string[] = []
  for (let i = 0; i < lineMeta.length; i++) {
    const row = lineMeta[i]!
    if (i === 0) {
      parts.push(row.text)
      continue
    }
    const prev = lineMeta[i - 1]!
    const gap = prev.y - row.y
    const sep = gap > paragraphGap ? '\n\n' : '\n'
    parts.push(sep + row.text)
  }
  return parts.join('').trim()
}

/**
 * Progress while extracting the full document (1-based page index).
 */
export interface ExtractFullTextProgress {
  /** Page currently being processed */
  currentPage: number
  /** Total pages in the document */
  totalPages: number
}

/**
 * Extract plain text from a single page (1-based index).
 */
export async function extractPageText(doc: PDFDocumentProxy, pageNumber: number): Promise<string> {
  if (pageNumber < 1 || pageNumber > doc.numPages) {
    throw new RangeError(`pageNumber out of range: ${String(pageNumber)}`)
  }
  const page = await doc.getPage(pageNumber)
  const content = await page.getTextContent()
  return reconstructFromItems([...content.items])
}

/**
 * Extract text from every page; pages separated by double newlines.
 *
 * @param onProgress - Optional callback with the page index currently being processed (1-based).
 */
export async function extractFullText(
  doc: PDFDocumentProxy,
  onProgress?: (progress: ExtractFullTextProgress) => void,
): Promise<string> {
  const totalPages = doc.numPages
  const chunks: string[] = []
  for (let pageIndex = 1; pageIndex <= totalPages; pageIndex++) {
    onProgress?.({ currentPage: pageIndex, totalPages })
    chunks.push(await extractPageText(doc, pageIndex))
  }
  return chunks.join('\n\n').trim()
}
