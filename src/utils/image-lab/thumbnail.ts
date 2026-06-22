import type { Size, ThumbnailResult } from '@/types/imageLab'
import { fitInside } from './idPhotoProcessor'

function createCanvas(width: number, height: number): HTMLCanvasElement | OffscreenCanvas {
  if (typeof OffscreenCanvas !== 'undefined') {
    return new OffscreenCanvas(width, height)
  }
  const canvas = document.createElement('canvas')
  canvas.width = width
  canvas.height = height
  return canvas
}

async function canvasToBlob(
  canvas: HTMLCanvasElement | OffscreenCanvas,
  type: string,
  quality: number,
): Promise<Blob> {
  if ('convertToBlob' in canvas) {
    return canvas.convertToBlob({ type, quality })
  }

  return new Promise((resolve, reject) => {
    canvas.toBlob((blob) => {
      if (blob) {
        resolve(blob)
        return
      }
      reject(new Error('Thumbnail canvas export failed'))
    }, type, quality)
  })
}

export function calculateThumbnailSize(width: number, height: number, maxEdge = 320): Size {
  return fitInside(width, height, maxEdge)
}

export async function createImageThumbnail(file: File, maxEdge = 320): Promise<ThumbnailResult> {
  const bitmap = await createImageBitmap(file)
  try {
    const size = calculateThumbnailSize(bitmap.width, bitmap.height, maxEdge)
    const canvas = createCanvas(size.width, size.height)
    const context = canvas.getContext('2d') as CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D | null
    if (!context) {
      throw new Error('Canvas 2D context unavailable')
    }
    context.drawImage(bitmap, 0, 0, size.width, size.height)
    const blob = await canvasToBlob(canvas, 'image/jpeg', 0.82)
    return {
      ...size,
      blob,
      url: URL.createObjectURL(blob),
    }
  } finally {
    bitmap.close()
  }
}
