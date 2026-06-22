import { PDFDocument, degrees } from 'pdf-lib'

/**
 * Describes a page mutation before saving.
 */
export interface PageOperation {
  /** 0-based page index in the original document */
  originalIndex: number
  /** Cumulative clockwise rotation applied (in degrees, multiples of 90) */
  rotation: number
}

/**
 * Apply page-level operations (reorder, rotate, delete) and return the new PDF bytes.
 *
 * @param data - The original PDF bytes.
 * @param operations - Ordered list of pages to include. Pages not listed are deleted.
 *   The order determines the final page sequence.
 */
export async function applyPageOperations(
  data: ArrayBuffer,
  operations: ReadonlyArray<PageOperation>,
): Promise<Uint8Array> {
  const srcDoc = await PDFDocument.load(data)
  const destDoc = await PDFDocument.create()

  const indices = operations.map((op) => op.originalIndex)
  const copiedPages = await destDoc.copyPages(srcDoc, indices)

  for (let i = 0; i < copiedPages.length; i += 1) {
    const page = copiedPages[i]
    const op = operations[i]
    if (!page || !op) {
      continue
    }
    if (op.rotation !== 0) {
      const currentRotation = page.getRotation().angle
      page.setRotation(degrees(currentRotation + op.rotation))
    }
    destDoc.addPage(page)
  }

  return destDoc.save()
}
