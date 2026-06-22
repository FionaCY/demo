import { PDFDocument } from 'pdf-lib'

/**
 * Inclusive zero-based page interval within a PDF.
 */
export interface PageRange {
  /** First page index (0-based, inclusive) */
  start: number
  /** Last page index (0-based, inclusive) */
  end: number
}

async function saveRangeAsNewPdf(
  sourcePdf: PDFDocument,
  start: number,
  endInclusive: number,
): Promise<Uint8Array> {
  const newPdf = await PDFDocument.create()
  const indices: number[] = []
  for (let i = start; i <= endInclusive; i += 1) {
    indices.push(i)
  }
  const copiedPages = await newPdf.copyPages(sourcePdf, indices)
  for (const page of copiedPages) {
    newPdf.addPage(page)
  }
  return newPdf.save()
}

function assertValidRange(
  range: PageRange,
  pageCount: number,
): void {
  if (
    range.start < 0 ||
    range.end < range.start ||
    range.end >= pageCount
  ) {
    throw new RangeError('Invalid page range')
  }
}

/**
 * Split PDF into one file per range (each range is inclusive, 0-based).
 */
export async function splitByRanges(
  data: ArrayBuffer,
  ranges: PageRange[],
): Promise<Uint8Array[]> {
  if (ranges.length === 0) {
    return []
  }
  const sourcePdf = await PDFDocument.load(data)
  const pageCount = sourcePdf.getPageCount()
  const results: Uint8Array[] = []
  for (const range of ranges) {
    assertValidRange(range, pageCount)
    const bytes = await saveRangeAsNewPdf(sourcePdf, range.start, range.end)
    results.push(bytes)
  }
  return results
}

/**
 * Split PDF into chunks of up to `pagesPerChunk` consecutive pages.
 */
export async function splitByFixedSize(
  data: ArrayBuffer,
  pagesPerChunk: number,
): Promise<Uint8Array[]> {
  if (!Number.isInteger(pagesPerChunk) || pagesPerChunk < 1) {
    throw new RangeError('pagesPerChunk must be a positive integer')
  }
  const sourcePdf = await PDFDocument.load(data)
  const pageCount = sourcePdf.getPageCount()
  const results: Uint8Array[] = []
  for (let start = 0; start < pageCount; start += pagesPerChunk) {
    const endInclusive = Math.min(start + pagesPerChunk - 1, pageCount - 1)
    const bytes = await saveRangeAsNewPdf(sourcePdf, start, endInclusive)
    results.push(bytes)
  }
  return results
}

/**
 * Extract a single page (0-based index) as a new PDF.
 */
export async function extractSinglePage(
  data: ArrayBuffer,
  pageIndex: number,
): Promise<Uint8Array> {
  const sourcePdf = await PDFDocument.load(data)
  const pageCount = sourcePdf.getPageCount()
  if (pageIndex < 0 || pageIndex >= pageCount) {
    throw new RangeError('Invalid page index')
  }
  return saveRangeAsNewPdf(sourcePdf, pageIndex, pageIndex)
}

/**
 * Parse human-entered ranges like "1-5, 6, 8-10" (1-based, inclusive) into {@link PageRange} values.
 */
export function parseHumanPageRanges(
  input: string,
  totalPages: number,
): PageRange[] | null {
  const trimmed = input.trim()
  if (!trimmed) {
    return null
  }
  const segments = trimmed.split(',')
  const ranges: PageRange[] = []
  for (const segment of segments) {
    const match = segment.trim().match(/^(\d+)(?:-(\d+))?$/)
    const startStr = match?.[1]
    if (!match || startStr === undefined) {
      return null
    }
    const startOneBased = Number.parseInt(startStr, 10)
    const endStr = match[2]
    const endOneBased = endStr !== undefined ? Number.parseInt(endStr, 10) : startOneBased
    if (
      !Number.isFinite(startOneBased) ||
      !Number.isFinite(endOneBased) ||
      startOneBased < 1 ||
      endOneBased < startOneBased ||
      startOneBased > totalPages ||
      endOneBased > totalPages
    ) {
      return null
    }
    ranges.push({
      start: startOneBased - 1,
      end: endOneBased - 1,
    })
  }
  return ranges
}
