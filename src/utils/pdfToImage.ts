import type { PDFDocumentProxy } from 'pdfjs-dist'

import { ensurePdfJsWorker } from '@/utils/pdfSetup'

/** Options for rasterizing a PDF page to a bitmap blob. */
export interface RenderOptions {
  /** Target resolution in dots per inch (PDF user space uses 72 DPI). */
  dpi: number
  /** Output image MIME type. */
  format: 'image/jpeg' | 'image/png'
  /** JPEG quality in 0–1; ignored for PNG. */
  quality?: number
}

function canvasToBlob(
  canvas: HTMLCanvasElement,
  format: 'image/jpeg' | 'image/png',
  quality: number | undefined,
): Promise<Blob> {
  return new Promise((resolve, reject) => {
    const jpegQuality = format === 'image/jpeg' ? (quality ?? 0.92) : undefined
    canvas.toBlob(
      (blob) => {
        if (blob) {
          resolve(blob)
          return
        }
        reject(new Error('Canvas toBlob returned null'))
      },
      format,
      jpegQuality,
    )
  })
}

/**
 * Render a single PDF page to an image blob at the given DPI and format.
 */
export async function renderPageToBlob(
  doc: PDFDocumentProxy,
  pageNumber: number,
  options: RenderOptions,
): Promise<Blob> {
  ensurePdfJsWorker()
  const page = await doc.getPage(pageNumber)
  try {
    const scale = options.dpi / 72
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
    return await canvasToBlob(canvas, options.format, options.quality)
  } finally {
    page.cleanup()
  }
}

/**
 * Render every page in order. Pages are processed serially to limit memory use.
 */
export async function renderAllPagesToBlobs(
  doc: PDFDocumentProxy,
  options: RenderOptions,
  onProgress?: (current: number, total: number) => void,
): Promise<Blob[]> {
  const total = doc.numPages
  const blobs: Blob[] = []
  for (let pageIndex = 1; pageIndex <= total; pageIndex++) {
    if (onProgress) {
      onProgress(pageIndex, total)
    }
    const blob = await renderPageToBlob(doc, pageIndex, options)
    blobs.push(blob)
  }
  return blobs
}

/**
 * Parse a page range like `3` or `1-5` into 1-based page numbers within the document.
 */
export function parsePageRangeToOneBasedIndices(input: string, totalPages: number): number[] {
  const trimmed = input.trim()
  if (trimmed.length === 0) {
    throw new RangeError('Empty page range')
  }
  const dashIndex = trimmed.indexOf('-')
  if (dashIndex === -1) {
    const page = Number.parseInt(trimmed, 10)
    if (!Number.isFinite(page) || page < 1 || page > totalPages) {
      throw new RangeError('Invalid page number')
    }
    return [page]
  }
  const start = Number.parseInt(trimmed.slice(0, dashIndex).trim(), 10)
  const end = Number.parseInt(trimmed.slice(dashIndex + 1).trim(), 10)
  if (
    !Number.isFinite(start) ||
    !Number.isFinite(end) ||
    start < 1 ||
    end > totalPages ||
    start > end
  ) {
    throw new RangeError('Invalid page range')
  }
  return Array.from({ length: end - start + 1 }, (_, offset) => start + offset)
}
