export interface CropRect {
  x: number
  y: number
  width: number
  height: number
}

export type CropHandle = 'n' | 's' | 'e' | 'w' | 'ne' | 'nw' | 'se' | 'sw'

const MIN_CROP_SIZE = 16

function roundRect(rect: CropRect): CropRect {
  return {
    x: Math.round(rect.x),
    y: Math.round(rect.y),
    width: Math.round(rect.width),
    height: Math.round(rect.height),
  }
}

export function clampCropRect(rect: CropRect, imageWidth: number, imageHeight: number): CropRect {
  const width = Math.min(Math.max(MIN_CROP_SIZE, rect.width), imageWidth)
  const height = Math.min(Math.max(MIN_CROP_SIZE, rect.height), imageHeight)
  const x = Math.min(Math.max(0, rect.x), imageWidth - width)
  const y = Math.min(Math.max(0, rect.y), imageHeight - height)
  return roundRect({ x, y, width, height })
}

export function centerCropRect(
  imageWidth: number,
  imageHeight: number,
  requestedWidth: number,
  requestedHeight: number,
): CropRect {
  const width = Math.min(Math.max(MIN_CROP_SIZE, requestedWidth), imageWidth)
  const height = Math.min(Math.max(MIN_CROP_SIZE, requestedHeight), imageHeight)
  return roundRect({
    x: (imageWidth - width) / 2,
    y: (imageHeight - height) / 2,
    width,
    height,
  })
}

export function createMaxCropRect(
  imageWidth: number,
  imageHeight: number,
  aspectRatio: number | null,
): CropRect {
  if (!aspectRatio) {
    return { x: 0, y: 0, width: imageWidth, height: imageHeight }
  }
  const imageRatio = imageWidth / imageHeight
  if (imageRatio > aspectRatio) {
    const width = imageHeight * aspectRatio
    return centerCropRect(imageWidth, imageHeight, width, imageHeight)
  }
  const height = imageWidth / aspectRatio
  return centerCropRect(imageWidth, imageHeight, imageWidth, height)
}

export function scaleRect(rect: CropRect, scale: number): CropRect {
  return roundRect({
    x: rect.x * scale,
    y: rect.y * scale,
    width: rect.width * scale,
    height: rect.height * scale,
  })
}

export function moveCropRect(
  rect: CropRect,
  deltaX: number,
  deltaY: number,
  imageWidth: number,
  imageHeight: number,
): CropRect {
  return clampCropRect(
    {
      ...rect,
      x: rect.x + deltaX,
      y: rect.y + deltaY,
    },
    imageWidth,
    imageHeight,
  )
}

export function resizeCropRect(
  rect: CropRect,
  handle: CropHandle,
  nextWidth: number,
  nextHeight: number,
  imageWidth: number,
  imageHeight: number,
  aspectRatio: number | null,
): CropRect {
  let x = rect.x
  let y = rect.y
  let width = Math.max(MIN_CROP_SIZE, nextWidth)
  let height = Math.max(MIN_CROP_SIZE, nextHeight)

  if (aspectRatio) {
    if (handle === 'e' || handle === 'w') {
      height = width / aspectRatio
    } else if (handle === 'n' || handle === 's') {
      width = height * aspectRatio
    } else if (width / height > aspectRatio) {
      width = height * aspectRatio
    } else {
      height = width / aspectRatio
    }
  }

  if (handle.includes('w')) {
    x = rect.x + rect.width - width
  }
  if (handle.includes('n')) {
    y = rect.y + rect.height - height
  }

  return clampCropRect({ x, y, width, height }, imageWidth, imageHeight)
}
