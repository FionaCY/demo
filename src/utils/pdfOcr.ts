/** Logger message shape from tesseract.js worker (subset used for progress). */
interface TesseractLoggerMessage {
  status: string
  progress?: number
}

export interface OcrPageResult {
  /** 1-based page number */
  pageNumber: number
  /** Recognized text */
  text: string
  /** Average confidence (0–100) */
  confidence: number
}

export interface OcrProgress {
  /** Current page being processed (1-based, matches PDF page index) */
  currentPage: number
  /** Total pages in this OCR run */
  totalPages: number
  /** Current page recognition progress (0–1) */
  pageProgress: number
}

function normalizeConfidence(value: number | undefined): number {
  if (typeof value !== 'number' || Number.isNaN(value)) {
    return 0
  }
  return value
}

/**
 * Run OCR on a single page image blob (creates and terminates its own worker).
 */
export async function recognizePdfPage(
  imageBlob: Blob,
  language: string,
  onProgress?: (progress: number) => void,
): Promise<OcrPageResult> {
  const { createWorker } = await import('tesseract.js')
  const worker = await createWorker(language, undefined, {
    logger: (message: TesseractLoggerMessage) => {
      if (message.status === 'recognizing text' && onProgress) {
        onProgress(typeof message.progress === 'number' ? message.progress : 0)
      }
    },
  })
  try {
    const result = await worker.recognize(imageBlob)
    return {
      pageNumber: 0,
      text: result.data.text,
      confidence: normalizeConfidence(result.data.confidence),
    }
  } finally {
    await worker.terminate()
  }
}

/**
 * Run OCR on multiple page images with one worker (loads language data once).
 */
export async function recognizePdfPageImages(
  pages: ReadonlyArray<{ pageNumber: number; blob: Blob }>,
  language: string,
  onProgress?: (progress: OcrProgress) => void,
): Promise<OcrPageResult[]> {
  const { createWorker } = await import('tesseract.js')
  const totalPages = pages.length
  let activePageForLogger = pages[0]?.pageNumber ?? 0

  const worker = await createWorker(language, undefined, {
    logger: (message: TesseractLoggerMessage) => {
      if (message.status === 'recognizing text' && onProgress) {
        onProgress({
          currentPage: activePageForLogger,
          totalPages,
          pageProgress: typeof message.progress === 'number' ? message.progress : 0,
        })
      }
    },
  })

  const results: OcrPageResult[] = []
  try {
    for (const { pageNumber, blob } of pages) {
      activePageForLogger = pageNumber
      onProgress?.({
        currentPage: pageNumber,
        totalPages,
        pageProgress: 0,
      })
      const result = await worker.recognize(blob)
      results.push({
        pageNumber,
        text: result.data.text,
        confidence: normalizeConfidence(result.data.confidence),
      })
    }
  } finally {
    await worker.terminate()
  }
  return results
}
