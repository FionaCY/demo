/**
 * Binary PDF loaded in memory for pdf-lib / pdf.js.
 */
export interface PdfSourceFile {
  /** Stable id for list keys and PageRef.sourceId */
  id: string
  /** Original file name for UI and downloads */
  fileName: string
  /** Total pages in this document */
  pageCount: number
  /** Raw PDF bytes */
  data: ArrayBuffer
}

/**
 * Single page taken from a source PDF (0-based page index for pdf-lib).
 */
export interface PageRef {
  /** Matches PdfSourceFile.id */
  sourceId: string
  /** Zero-based index within that source */
  pageIndex: number
}

/**
 * First-page preview for UI lists.
 */
export interface PdfThumbnail {
  /** PNG data URL suitable for img src */
  dataUrl: string
}
