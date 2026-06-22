import { PDFDocument } from 'pdf-lib'
import type { PageRef, PdfSourceFile } from '@/types/pdf'

/**
 * Append entire PDFs in order into one document.
 */
export async function mergeFullPdfs(sources: PdfSourceFile[]): Promise<Uint8Array> {
  const merged = await PDFDocument.create()
  for (const src of sources) {
    const doc = await PDFDocument.load(src.data)
    const pageIndices = doc.getPageIndices()
    const copiedPages = await merged.copyPages(doc, pageIndices)
    for (const page of copiedPages) {
      merged.addPage(page)
    }
  }
  return merged.save()
}

/**
 * Build one PDF from an ordered list of page picks (0-based pageIndex per source).
 */
export async function mergePdfPages(
  sources: PdfSourceFile[],
  orderedPageRefs: PageRef[],
): Promise<Uint8Array> {
  const sourceById = new Map(sources.map((item) => [item.id, item] as const))
  const merged = await PDFDocument.create()
  for (const ref of orderedPageRefs) {
    const src = sourceById.get(ref.sourceId)
    if (!src) {
      continue
    }
    const doc = await PDFDocument.load(src.data)
    const copiedPages = await merged.copyPages(doc, [ref.pageIndex])
    const firstPage = copiedPages[0]
    if (firstPage) {
      merged.addPage(firstPage)
    }
  }
  return merged.save()
}
