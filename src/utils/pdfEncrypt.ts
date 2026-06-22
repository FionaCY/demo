import { PDFDocument } from 'pdf-lib-with-encrypt'

/**
 * User-facing permission flags for PDF standard security (mapped to pdf-lib-with-encrypt).
 */
export interface PdfPermissions {
  /** When true, printing is allowed for the user password. */
  printing?: boolean
  /** When true, copying/extracting content is allowed. */
  copying?: boolean
  /** When true, modifying the document (except annotations/forms per handler) is allowed. */
  modifying?: boolean
}

/**
 * Options for encrypting a PDF with passwords and permission bits.
 */
export interface EncryptOptions {
  /** Password required to open the document (user password). */
  userPassword: string
  /** Owner password; full access. Defaults to user password when omitted or empty. */
  ownerPassword?: string
  /** Permission flags applied when opening with the user password. */
  permissions: PdfPermissions
}

function buildUserPermission(permissions: PdfPermissions) {
  return {
    printing: permissions.printing ?? true,
    copying: permissions.copying ?? true,
    modifying: permissions.modifying ?? true,
  }
}

/**
 * Load a PDF, apply standard security (AES), and return encrypted bytes.
 */
export async function encryptPdf(
  data: ArrayBuffer,
  options: EncryptOptions,
): Promise<Uint8Array> {
  const pdfDoc = await PDFDocument.load(data)
  const trimmedOwner = options.ownerPassword?.trim()
  const ownerPassword =
    trimmedOwner !== undefined && trimmedOwner.length > 0
      ? trimmedOwner
      : options.userPassword

  await pdfDoc.encrypt({
    userPassword: options.userPassword,
    ownerPassword,
    permissions: buildUserPermission(options.permissions),
  })

  return pdfDoc.save()
}

/**
 * Load an encrypted PDF with the password and save without encryption.
 */
export async function decryptPdf(data: ArrayBuffer, password: string): Promise<Uint8Array> {
  const pdfDoc = await PDFDocument.load(data, { password })
  return pdfDoc.save()
}
