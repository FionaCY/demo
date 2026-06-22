import type {
  ImageOutputFormat,
  ImageConvertOptions,
  ImageCompressOptions,
  ImageResizeOptions,
  ImageCropOptions,
  TextWatermarkOptions,
  ImageWatermarkOptions,
  WatermarkOptions,
  WatermarkPosition,
} from '@/types/image'

const FORMAT_MIME_MAP: Record<ImageOutputFormat, string> = {
  jpeg: 'image/jpeg',
  png: 'image/png',
  webp: 'image/webp',
}

async function fileToImageBitmap(file: File): Promise<ImageBitmap> {
  if (file.type === 'image/heic' || file.name.toLowerCase().endsWith('.heic')) {
    const { heicTo } = await import('heic-to')
    const buffer = await file.arrayBuffer()
    const convertedBlob = await heicTo({
      blob: new Blob([buffer]),
      type: 'image/jpeg',
      quality: 1,
    })
    return createImageBitmap(convertedBlob)
  }
  return createImageBitmap(file)
}

function createCanvasFromBitmap(bitmap: ImageBitmap): {
  canvas: OffscreenCanvas
  ctx: OffscreenCanvasRenderingContext2D
} {
  const canvas = new OffscreenCanvas(bitmap.width, bitmap.height)
  const ctx = canvas.getContext('2d')
  if (!ctx) throw new Error('Failed to get 2D context')
  ctx.drawImage(bitmap, 0, 0)
  return { canvas, ctx }
}

async function canvasToBlob(
  canvas: OffscreenCanvas,
  format: ImageOutputFormat,
  quality: number,
): Promise<Blob> {
  const mime = FORMAT_MIME_MAP[format]
  const blob = await canvas.convertToBlob({
    type: mime,
    quality: format === 'png' ? undefined : quality / 100,
  })
  return blob
}

export async function convertImage(file: File, options: ImageConvertOptions): Promise<Blob> {
  const bitmap = await fileToImageBitmap(file)
  const { canvas } = createCanvasFromBitmap(bitmap)
  const blob = await canvasToBlob(canvas, options.outputFormat, options.quality)
  bitmap.close()
  return blob
}

export async function compressImage(file: File, options: ImageCompressOptions): Promise<Blob> {
  const bitmap = await fileToImageBitmap(file)
  const { canvas } = createCanvasFromBitmap(bitmap)
  const extension = file.name.split('.').pop()?.toLowerCase() ?? 'jpeg'
  const format: ImageOutputFormat =
    extension === 'png' ? 'png' : extension === 'webp' ? 'webp' : 'jpeg'
  const blob = await canvasToBlob(canvas, format, options.quality)
  bitmap.close()
  return blob
}

export async function resizeImage(file: File, options: ImageResizeOptions): Promise<Blob> {
  const bitmap = await fileToImageBitmap(file)
  let targetWidth = options.width
  let targetHeight = options.height

  if (options.keepAspectRatio) {
    const ratio = Math.min(targetWidth / bitmap.width, targetHeight / bitmap.height)
    targetWidth = Math.round(bitmap.width * ratio)
    targetHeight = Math.round(bitmap.height * ratio)
  }

  const canvas = new OffscreenCanvas(targetWidth, targetHeight)
  const ctx = canvas.getContext('2d')
  if (!ctx) throw new Error('Failed to get 2D context')
  ctx.drawImage(bitmap, 0, 0, targetWidth, targetHeight)

  const extension = file.name.split('.').pop()?.toLowerCase() ?? 'jpeg'
  const format: ImageOutputFormat =
    extension === 'png' ? 'png' : extension === 'webp' ? 'webp' : 'jpeg'
  const blob = await canvasToBlob(canvas, format, 90)
  bitmap.close()
  return blob
}

export async function cropImage(file: File, options: ImageCropOptions): Promise<Blob> {
  const bitmap = await fileToImageBitmap(file)
  const canvas = new OffscreenCanvas(options.width, options.height)
  const ctx = canvas.getContext('2d')
  if (!ctx) throw new Error('Failed to get 2D context')
  ctx.drawImage(
    bitmap,
    options.x,
    options.y,
    options.width,
    options.height,
    0,
    0,
    options.width,
    options.height,
  )

  const extension = file.name.split('.').pop()?.toLowerCase() ?? 'jpeg'
  const format: ImageOutputFormat =
    extension === 'png' ? 'png' : extension === 'webp' ? 'webp' : 'jpeg'
  const blob = await canvasToBlob(canvas, format, 90)
  bitmap.close()
  return blob
}

function calculateWatermarkPosition(
  position: WatermarkPosition,
  canvasWidth: number,
  canvasHeight: number,
  watermarkWidth: number,
  watermarkHeight: number,
): { x: number; y: number } {
  const PADDING = 20
  const positions: Record<Exclude<WatermarkPosition, 'tiled'>, { x: number; y: number }> = {
    'top-left': { x: PADDING, y: PADDING + watermarkHeight },
    'top-center': { x: (canvasWidth - watermarkWidth) / 2, y: PADDING + watermarkHeight },
    'top-right': { x: canvasWidth - watermarkWidth - PADDING, y: PADDING + watermarkHeight },
    'middle-left': { x: PADDING, y: canvasHeight / 2 },
    center: { x: (canvasWidth - watermarkWidth) / 2, y: canvasHeight / 2 },
    'middle-right': { x: canvasWidth - watermarkWidth - PADDING, y: canvasHeight / 2 },
    'bottom-left': { x: PADDING, y: canvasHeight - PADDING },
    'bottom-center': { x: (canvasWidth - watermarkWidth) / 2, y: canvasHeight - PADDING },
    'bottom-right': { x: canvasWidth - watermarkWidth - PADDING, y: canvasHeight - PADDING },
  }
  if (position === 'tiled') return { x: 0, y: 0 }
  return positions[position]
}

async function applyTextWatermark(
  ctx: OffscreenCanvasRenderingContext2D,
  canvasWidth: number,
  canvasHeight: number,
  options: TextWatermarkOptions,
): Promise<void> {
  ctx.save()
  ctx.font = `${options.fontSize}px sans-serif`
  ctx.fillStyle = options.fontColor
  ctx.globalAlpha = options.opacity / 100

  const metrics = ctx.measureText(options.text)
  const textWidth = metrics.width
  const textHeight = options.fontSize

  if (options.position === 'tiled') {
    const spacingX = textWidth + 80
    const spacingY = textHeight + 80
    for (let y = textHeight; y < canvasHeight + spacingY; y += spacingY) {
      for (let x = 0; x < canvasWidth + spacingX; x += spacingX) {
        ctx.save()
        ctx.translate(x, y)
        ctx.rotate((options.rotation * Math.PI) / 180)
        ctx.fillText(options.text, 0, 0)
        ctx.restore()
      }
    }
  } else {
    const pos = calculateWatermarkPosition(
      options.position,
      canvasWidth,
      canvasHeight,
      textWidth,
      textHeight,
    )
    ctx.translate(pos.x, pos.y)
    ctx.rotate((options.rotation * Math.PI) / 180)
    ctx.fillText(options.text, 0, 0)
  }
  ctx.restore()
}

async function applyImageWatermark(
  ctx: OffscreenCanvasRenderingContext2D,
  canvasWidth: number,
  canvasHeight: number,
  options: ImageWatermarkOptions,
): Promise<void> {
  const logoBitmap = await createImageBitmap(options.logoBlob)
  const scale = options.logoSize / 100
  const logoWidth = logoBitmap.width * scale
  const logoHeight = logoBitmap.height * scale

  ctx.save()
  ctx.globalAlpha = options.opacity / 100

  if (options.position === 'tiled') {
    const spacingX = logoWidth + 60
    const spacingY = logoHeight + 60
    for (let y = 0; y < canvasHeight + spacingY; y += spacingY) {
      for (let x = 0; x < canvasWidth + spacingX; x += spacingX) {
        ctx.drawImage(logoBitmap, x, y, logoWidth, logoHeight)
      }
    }
  } else {
    const pos = calculateWatermarkPosition(
      options.position,
      canvasWidth,
      canvasHeight,
      logoWidth,
      logoHeight,
    )
    ctx.drawImage(logoBitmap, pos.x, pos.y - logoHeight, logoWidth, logoHeight)
  }

  ctx.restore()
  logoBitmap.close()
}

export async function addWatermark(file: File, options: WatermarkOptions): Promise<Blob> {
  const bitmap = await fileToImageBitmap(file)
  const { canvas, ctx } = createCanvasFromBitmap(bitmap)

  if (options.type === 'text') {
    await applyTextWatermark(ctx, canvas.width, canvas.height, options)
  } else {
    await applyImageWatermark(ctx, canvas.width, canvas.height, options)
  }

  const extension = file.name.split('.').pop()?.toLowerCase() ?? 'jpeg'
  const format: ImageOutputFormat =
    extension === 'png' ? 'png' : extension === 'webp' ? 'webp' : 'jpeg'
  const blob = await canvasToBlob(canvas, format, 92)
  bitmap.close()
  return blob
}

export function getOutputFileName(originalName: string, outputFormat: ImageOutputFormat): string {
  const nameWithoutExt = originalName.replace(/\.[^.]+$/, '')
  return `${nameWithoutExt}.${outputFormat === 'jpeg' ? 'jpg' : outputFormat}`
}

export function formatFileSize(bytes: number): string {
  if (bytes >= 1024 * 1024) return `${(bytes / (1024 * 1024)).toFixed(1)} MB`
  if (bytes >= 1024) return `${(bytes / 1024).toFixed(1)} KB`
  return `${bytes} B`
}

export function isHeicFile(file: File): boolean {
  return file.type === 'image/heic' || file.name.toLowerCase().endsWith('.heic')
}
