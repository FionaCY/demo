import type {
  CoverCropRect,
  IdPhotoBackgroundId,
  IdPhotoSpecId,
  Size,
} from '@/types/imageLab'
import { getIdPhotoBackgroundColor, getIdPhotoSpec } from './idPhotoConfig'

export function createIdPhotoOutputName(
  originalName: string,
  specId: IdPhotoSpecId,
  backgroundId: IdPhotoBackgroundId,
): string {
  const baseName = originalName.replace(/\.[^.]+$/, '') || 'id-photo'
  return `${baseName}-${specId}-${backgroundId}.jpg`
}

export function fitInside(width: number, height: number, maxEdge: number): Size {
  const safeWidth = Math.max(1, width)
  const safeHeight = Math.max(1, height)
  const safeMaxEdge = Math.max(1, maxEdge)
  const scale = Math.min(safeMaxEdge / Math.max(safeWidth, safeHeight), 1)

  return {
    width: Math.max(1, Math.round(safeWidth * scale)),
    height: Math.max(1, Math.round(safeHeight * scale)),
  }
}

export function calculateCoverCrop(
  sourceWidth: number,
  sourceHeight: number,
  targetWidth: number,
  targetHeight: number,
): CoverCropRect {
  const sourceRatio = sourceWidth / sourceHeight
  const targetRatio = targetWidth / targetHeight

  if (sourceRatio > targetRatio) {
    const sw = Math.round(sourceHeight * targetRatio)
    return {
      sx: Math.round((sourceWidth - sw) / 2),
      sy: 0,
      sw,
      sh: sourceHeight,
    }
  }

  const sh = Math.round(sourceWidth / targetRatio)
  return {
    sx: 0,
    sy: Math.round((sourceHeight - sh) / 2),
    sw: sourceWidth,
    sh,
  }
}

interface CanvasLike {
  width: number
  height: number
  getContext(contextId: '2d', options?: CanvasRenderingContext2DSettings): CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D | null
}

export interface ProcessIdPhotoOptions {
  specId: IdPhotoSpecId
  backgroundId: IdPhotoBackgroundId
  quality?: number
  portraitMask?: Float32Array
}

export interface ProcessIdPhotoResult {
  blob: Blob
  width: number
  height: number
  mode: 'ai-mask' | 'canvas-fallback' | 'original'
}

function createCanvas(width: number, height: number): HTMLCanvasElement | OffscreenCanvas {
  if (typeof OffscreenCanvas !== 'undefined') {
    return new OffscreenCanvas(width, height)
  }

  const canvas = document.createElement('canvas')
  canvas.width = width
  canvas.height = height
  return canvas
}

function get2dContext(canvas: CanvasLike): CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D {
  const context = canvas.getContext('2d', { willReadFrequently: true })
  if (!context) {
    throw new Error('Canvas 2D context unavailable')
  }
  return context
}

async function canvasToJpegBlob(
  canvas: HTMLCanvasElement | OffscreenCanvas,
  quality: number,
): Promise<Blob> {
  if ('convertToBlob' in canvas) {
    return canvas.convertToBlob({ type: 'image/jpeg', quality })
  }

  return new Promise((resolve, reject) => {
    canvas.toBlob((blob) => {
      if (blob) {
        resolve(blob)
        return
      }
      reject(new Error('ID photo export failed'))
    }, 'image/jpeg', quality)
  })
}

function estimateCornerBackground(data: Uint8ClampedArray, width: number, height: number): [number, number, number] {
  const sampleSize = Math.max(4, Math.round(Math.min(width, height) * 0.06))
  const points = [
    [0, 0],
    [width - sampleSize, 0],
    [0, height - sampleSize],
    [width - sampleSize, height - sampleSize],
  ] as const
  let r = 0
  let g = 0
  let b = 0
  let count = 0

  for (const [startX, startY] of points) {
    for (let y = startY; y < startY + sampleSize; y += 1) {
      for (let x = startX; x < startX + sampleSize; x += 1) {
        const index = (y * width + x) * 4
        r += data[index] ?? 0
        g += data[index + 1] ?? 0
        b += data[index + 2] ?? 0
        count += 1
      }
    }
  }

  return [Math.round(r / count), Math.round(g / count), Math.round(b / count)]
}

function colorDistance(
  data: Uint8ClampedArray,
  pixelIndex: number,
  color: [number, number, number],
): number {
  const dr = (data[pixelIndex] ?? 0) - color[0]
  const dg = (data[pixelIndex + 1] ?? 0) - color[1]
  const db = (data[pixelIndex + 2] ?? 0) - color[2]
  return Math.sqrt(dr * dr + dg * dg + db * db)
}

function createFallbackBackgroundMask(
  data: Uint8ClampedArray,
  width: number,
  height: number,
): Uint8Array {
  const background = estimateCornerBackground(data, width, height)
  const visited = new Uint8Array(width * height)
  const stack: number[] = []
  const threshold = 46

  for (let x = 0; x < width; x += 1) {
    stack.push(x, (height - 1) * width + x)
  }
  for (let y = 0; y < height; y += 1) {
    stack.push(y * width, y * width + width - 1)
  }

  while (stack.length > 0) {
    const index = stack.pop()
    if (index === undefined || visited[index] === 1) {
      continue
    }

    const pixelIndex = index * 4
    if (colorDistance(data, pixelIndex, background) > threshold) {
      continue
    }

    visited[index] = 1
    const x = index % width
    const y = Math.floor(index / width)
    if (x > 0) stack.push(index - 1)
    if (x < width - 1) stack.push(index + 1)
    if (y > 0) stack.push(index - width)
    if (y < height - 1) stack.push(index + width)
  }

  return visited
}

function hexToRgb(hex: string): [number, number, number] {
  const normalized = hex.replace('#', '')
  return [
    Number.parseInt(normalized.slice(0, 2), 16),
    Number.parseInt(normalized.slice(2, 4), 16),
    Number.parseInt(normalized.slice(4, 6), 16),
  ]
}

function replaceBackground(
  imageData: ImageData,
  backgroundColor: string,
  portraitMask?: Float32Array,
): ImageData {
  const rgb = hexToRgb(backgroundColor)
  const { data, width, height } = imageData
  const fallbackBackgroundMask = portraitMask ? null : createFallbackBackgroundMask(data, width, height)

  for (let pixel = 0; pixel < width * height; pixel += 1) {
    const index = pixel * 4
    const portraitAlpha = portraitMask ? Math.max(0, Math.min(1, portraitMask[pixel] ?? 0)) : (fallbackBackgroundMask?.[pixel] === 1 ? 0 : 1)
    const backgroundAlpha = 1 - portraitAlpha
    data[index] = Math.round((data[index] ?? 0) * portraitAlpha + rgb[0] * backgroundAlpha)
    data[index + 1] = Math.round((data[index + 1] ?? 0) * portraitAlpha + rgb[1] * backgroundAlpha)
    data[index + 2] = Math.round((data[index + 2] ?? 0) * portraitAlpha + rgb[2] * backgroundAlpha)
    data[index + 3] = 255
  }

  return imageData
}

export async function processIdPhoto(
  file: File,
  options: ProcessIdPhotoOptions,
): Promise<ProcessIdPhotoResult> {
  const spec = getIdPhotoSpec(options.specId)
  const backgroundColor = getIdPhotoBackgroundColor(options.backgroundId)
  const bitmap = await createImageBitmap(file)
  const canvas = createCanvas(spec.width, spec.height)
  const context = get2dContext(canvas)
  const crop = calculateCoverCrop(bitmap.width, bitmap.height, spec.width, spec.height)

  try {
    context.drawImage(
      bitmap,
      crop.sx,
      crop.sy,
      crop.sw,
      crop.sh,
      0,
      0,
      spec.width,
      spec.height,
    )

    if (backgroundColor) {
      const imageData = context.getImageData(0, 0, spec.width, spec.height)
      const composited = replaceBackground(imageData, backgroundColor, options.portraitMask)
      context.putImageData(composited, 0, 0)
    }

    const blob = await canvasToJpegBlob(canvas, (options.quality ?? 0.92))
    return {
      blob,
      width: spec.width,
      height: spec.height,
      mode: backgroundColor ? (options.portraitMask ? 'ai-mask' : 'canvas-fallback') : 'original',
    }
  } finally {
    bitmap.close()
  }
}
