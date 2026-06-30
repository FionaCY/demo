import { describe, expect, it } from 'vitest'
import { routes } from './index'

describe('router', () => {
  it('redirects parent module paths to visible default pages', () => {
    const imageRoute = routes.find((route) => route.path === '/image')
    const pdfRoute = routes.find((route) => route.path === '/pdf')

    expect(imageRoute?.redirect).toEqual({ name: 'image-converter' })
    expect(pdfRoute?.redirect).toEqual({ name: 'pdf-merge' })
  })
})
