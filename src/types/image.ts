/** JPEG / PNG / WebP handled where supported by canvas */
export type RasterMimeType = 'image/jpeg' | 'image/png' | 'image/webp'

export type ImageOutputFormat = 'jpeg' | 'png' | 'webp'

export interface ImageConvertOptions {
  outputFormat: ImageOutputFormat
  /** 1–100 */
  quality: number
}

export interface ImageCompressOptions {
  /** 1–100 */
  quality: number
}

export interface ImageResizeOptions {
  width: number
  height: number
  keepAspectRatio: boolean
}

export interface ImageCropOptions {
  x: number
  y: number
  width: number
  height: number
}

export type WatermarkPosition =
  | 'top-left'
  | 'top-center'
  | 'top-right'
  | 'middle-left'
  | 'center'
  | 'middle-right'
  | 'bottom-left'
  | 'bottom-center'
  | 'bottom-right'
  | 'tiled'

export interface TextWatermarkOptions {
  type: 'text'
  text: string
  fontSize: number
  fontColor: string
  /** 0–100 */
  opacity: number
  rotation: number
  position: WatermarkPosition
}

export interface ImageWatermarkOptions {
  type: 'image'
  logoBlob: Blob
  /** 10–200 scale percent */
  logoSize: number
  /** 0–100 */
  opacity: number
  position: WatermarkPosition
}

export type WatermarkOptions = TextWatermarkOptions | ImageWatermarkOptions

/** Alias for callers that prefer “add watermark” naming */
export type AddWatermarkOptions = WatermarkOptions
