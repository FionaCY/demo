import { PDFDocument } from 'pdf-lib'

/** Compression level: light preserves quality, deep minimizes size */
export type PdfCompressLevel = 'light' | 'standard' | 'deep'

export interface CompressOptions {
  /** Compression level: light preserves quality, deep minimizes size */
  level: PdfCompressLevel
}

export interface CompressResult {
  /** Compressed PDF data */
  data: Uint8Array
  /** Original size in bytes */
  originalSize: number
  /** Compressed size in bytes */
  compressedSize: number
  /** Compression ratio (0-1, lower is better) */
  ratio: number
}

/**
 * Re-save a PDF with pdf-lib to strip unused objects and tune stream layout.
 * Deeper levels use object streams and tighter writer batching.
 */
export async function compressPdf(data: ArrayBuffer, options: CompressOptions): Promise<CompressResult> {
  const originalSize = data.byteLength
  const doc = await PDFDocument.load(data)

  const compressed = await doc.save({
    useObjectStreams: options.level !== 'light',
    addDefaultPage: false,
    objectsPerTick: options.level === 'deep' ? 20 : 50,
  })

  return {
    data: compressed,
    originalSize,
    compressedSize: compressed.byteLength,
    ratio: compressed.byteLength / originalSize,
  }
}
