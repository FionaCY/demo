import piexif from 'piexifjs'
import type { PiexifDict } from 'piexifjs'

export interface ExifRow {
  /** IFD section name */
  ifd: string
  /** Tag id */
  tag: string
  /** Display value */
  value: string
}

const IFD_ORDER = ['0th', 'Exif', 'GPS', '1st', 'Interop'] as const

export function dataUrlToBlob(dataUrl: string): Blob {
  const commaIdx = dataUrl.indexOf(',')
  if (commaIdx < 0) {
    return new Blob()
  }
  const header = dataUrl.slice(0, commaIdx)
  const body = dataUrl.slice(commaIdx + 1)
  const mimeMatch = /^data:(.*?);base64$/i.exec(header)
  const mime = mimeMatch?.[1] ?? 'image/jpeg'
  const binary = atob(body)
  const bytes = new Uint8Array(binary.length)
  for (let index = 0; index < binary.length; index += 1) {
    bytes[index] = binary.charCodeAt(index)
  }
  return new Blob([bytes], { type: mime })
}

export async function readFileAsDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader()
    reader.onload = () => {
      const result = reader.result
      if (typeof result === 'string') {
        resolve(result)
        return
      }
      reject(new Error('Unexpected FileReader result'))
    }
    reader.onerror = () => {
      reject(reader.error ?? new Error('File read failed'))
    }
    reader.readAsDataURL(file)
  })
}

function formatExifScalar(value: unknown): string {
  if (value === null || value === undefined) return ''
  if (typeof value === 'string' || typeof value === 'number' || typeof value === 'boolean') {
    return String(value)
  }
  try {
    const text = JSON.stringify(value)
    return text.length > 200 ? `${text.slice(0, 200)}…` : text
  } catch {
    return '[object]'
  }
}

export function flattenExif(exifObj: PiexifDict): ExifRow[] {
  const rows: ExifRow[] = []
  for (const ifdName of IFD_ORDER) {
    const section = exifObj[ifdName]
    if (!section || typeof section !== 'object' || Array.isArray(section)) continue
    const entries = section as Record<string, unknown>
    for (const [tag, value] of Object.entries(entries)) {
      if (tag === 'first_ifd_pointer') continue
      rows.push({ ifd: ifdName, tag, value: formatExifScalar(value) })
    }
  }
  return rows
}

export function parseGpsText(exifObj: PiexifDict): string {
  const coords = parseGpsCoords(exifObj)
  if (!coords) return ''
  return `${String(coords.lat.toFixed(6))}, ${String(coords.lng.toFixed(6))}`
}

export function parseGpsCoords(exifObj: PiexifDict): { lat: number; lng: number } | null {
  const gpsUnknown = exifObj.GPS
  if (!gpsUnknown || typeof gpsUnknown !== 'object' || Array.isArray(gpsUnknown)) {
    return null
  }
  const gps = gpsUnknown as Record<string, unknown>
  const latArr = gps[2]
  const latRef = gps[1]
  const lngArr = gps[4]
  const lngRef = gps[3]
  if (!Array.isArray(latArr) || typeof latRef !== 'string' || !Array.isArray(lngArr) || typeof lngRef !== 'string') {
    return null
  }
  try {
    const lat = piexif.GPSHelper.dmsRationalToDeg(latArr as number[][], latRef)
    const lng = piexif.GPSHelper.dmsRationalToDeg(lngArr as number[][], lngRef)
    return { lat, lng }
  } catch {
    return null
  }
}
