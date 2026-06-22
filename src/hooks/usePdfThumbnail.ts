import type { PDFDocumentProxy } from 'pdfjs-dist'
import type { PdfThumbnail } from '@/types/pdf'

const DEFAULT_MAX_WIDTH = 128

export function usePdfThumbnail(maxWidth: number = DEFAULT_MAX_WIDTH) {
  async function renderThumbnail(
    doc: PDFDocumentProxy,
    pageNumber: number,
  ): Promise<PdfThumbnail> {
    const page = await doc.getPage(pageNumber)
    const baseViewport = page.getViewport({ scale: 1 })
    const scale = Math.min(maxWidth / baseViewport.width, 1)
    const viewport = page.getViewport({ scale })
    const canvas = document.createElement('canvas')
    const context = canvas.getContext('2d')
    if (!context) {
      throw new Error('Canvas 2D context unavailable')
    }
    canvas.width = Math.floor(viewport.width)
    canvas.height = Math.floor(viewport.height)
    const renderTask = page.render({
      canvasContext: context,
      viewport,
      canvas,
    })
    await renderTask.promise
    return { dataUrl: canvas.toDataURL('image/png') }
  }

  return { renderThumbnail }
}
