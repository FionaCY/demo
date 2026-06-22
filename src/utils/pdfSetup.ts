import * as pdfjsLib from 'pdfjs-dist'
import type { PDFDocumentProxy } from 'pdfjs-dist'
import pdfWorkerUrl from 'pdfjs-dist/build/pdf.worker.mjs?url'

let isWorkerConfigured = false

function ensurePdfWorker(): void {
  if (!isWorkerConfigured) {
    pdfjsLib.GlobalWorkerOptions.workerSrc = pdfWorkerUrl
    isWorkerConfigured = true
  }
}

/** Ensure pdf.js worker is configured (for tools that use pdfjs directly). */
export function ensurePdfJsWorker(): void {
  ensurePdfWorker()
}

export { pdfjsLib }

/**
 * Load a PDF document for rendering (pdf.js). Prefer passing ArrayBuffer when you also need the same bytes for pdf-lib.
 */
export async function loadPdfDocumentFromFile(
  input: File | ArrayBuffer,
): Promise<PDFDocumentProxy> {
  ensurePdfWorker()
  const buffer = input instanceof File ? await input.arrayBuffer() : input
  const loadingTask = pdfjsLib.getDocument({ data: new Uint8Array(buffer) })
  return loadingTask.promise
}
