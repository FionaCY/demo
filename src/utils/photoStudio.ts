export type PhotoFilterPreset = 'clean' | 'vivid' | 'film' | 'mono'
export type IdPhotoBackground = 'original' | 'white' | 'red' | 'blue'
export type CropPreset = 'original' | 'square' | 'portrait34' | 'landscape43' | 'story916' | 'idOneInch' | 'idTwoInch'
export type PortraitEffect = 'none' | 'softFocus' | 'backgroundBlur' | 'backgroundDim'

export interface PhotoStudioOptions {
  filterPreset: PhotoFilterPreset
  filterIntensity: number
  exposure: number
  contrast: number
  saturation: number
  warmth: number
  highlights: number
  shadows: number
  skinSmooth: number
  skinBright: number
  background: IdPhotoBackground
  cropPreset: CropPreset
  portraitEffect: PortraitEffect
  sharpen: number
  grain: number
  vignette: number
  outputQuality: number
  maxEdge: number
}

export interface ThumbnailResult {
  url: string
  width: number
  height: number
}

export const DEFAULT_PHOTO_STUDIO_OPTIONS: PhotoStudioOptions = {
  filterPreset: 'clean',
  filterIntensity: 55,
  exposure: 0,
  contrast: 8,
  saturation: 8,
  warmth: 4,
  highlights: 0,
  shadows: 8,
  skinSmooth: 28,
  skinBright: 14,
  background: 'original',
  cropPreset: 'original',
  portraitEffect: 'none',
  sharpen: 12,
  grain: 0,
  vignette: 0,
  outputQuality: 90,
  maxEdge: 2400,
}

const ID_PHOTO_SIZES: Record<Extract<CropPreset, 'idOneInch' | 'idTwoInch'>, { width: number; height: number }> = {
  idOneInch: { width: 295, height: 413 },
  idTwoInch: { width: 413, height: 579 },
}

const BACKGROUND_COLORS: Record<Exclude<IdPhotoBackground, 'original'>, [number, number, number]> = {
  white: [255, 255, 255],
  red: [220, 36, 36],
  blue: [36, 108, 220],
}

function clampByte(value: number): number {
  return Math.max(0, Math.min(255, Math.round(value)))
}

function fitWithin(width: number, height: number, maxEdge: number): { width: number; height: number } {
  const safeMax = Math.max(1, maxEdge)
  const scale = Math.min(safeMax / Math.max(width, height), 1)
  return {
    width: Math.max(1, Math.round(width * scale)),
    height: Math.max(1, Math.round(height * scale)),
  }
}

async function fileToImageBitmap(file: File): Promise<ImageBitmap> {
  if (file.type === 'image/heic' || file.name.toLowerCase().endsWith('.heic')) {
    const { heicTo } = await import('heic-to')
    const convertedBlob = await heicTo({
      blob: new Blob([await file.arrayBuffer()]),
      type: 'image/jpeg',
      quality: 1,
    })
    return createImageBitmap(convertedBlob)
  }
  return createImageBitmap(file)
}

function createCanvas(width: number, height: number): HTMLCanvasElement {
  const canvas = document.createElement('canvas')
  canvas.width = width
  canvas.height = height
  return canvas
}

function get2dContext(canvas: HTMLCanvasElement): CanvasRenderingContext2D {
  const ctx = canvas.getContext('2d', { willReadFrequently: true })
  if (!ctx) {
    throw new Error('Canvas 2D context unavailable')
  }
  return ctx
}

function getCropAspectRatio(preset: CropPreset, sourceWidth: number, sourceHeight: number): number {
  if (preset === 'square') return 1
  if (preset === 'portrait34') return 3 / 4
  if (preset === 'landscape43') return 4 / 3
  if (preset === 'story916') return 9 / 16
  if (preset === 'idOneInch') return ID_PHOTO_SIZES.idOneInch.width / ID_PHOTO_SIZES.idOneInch.height
  if (preset === 'idTwoInch') return ID_PHOTO_SIZES.idTwoInch.width / ID_PHOTO_SIZES.idTwoInch.height
  return sourceWidth / sourceHeight
}

function drawImageCover(
  ctx: CanvasRenderingContext2D,
  image: CanvasImageSource,
  sourceWidth: number,
  sourceHeight: number,
  targetWidth: number,
  targetHeight: number,
): void {
  const sourceRatio = sourceWidth / sourceHeight
  const targetRatio = targetWidth / targetHeight
  let sx = 0
  let sy = 0
  let sw = sourceWidth
  let sh = sourceHeight

  if (sourceRatio > targetRatio) {
    sw = sourceHeight * targetRatio
    sx = (sourceWidth - sw) / 2
  } else {
    sh = sourceWidth / targetRatio
    sy = (sourceHeight - sh) / 2
  }
  ctx.drawImage(image, sx, sy, sw, sh, 0, 0, targetWidth, targetHeight)
}

async function drawImageToCanvas(
  file: File,
  maxEdge: number,
  cropPreset: CropPreset = 'original',
): Promise<HTMLCanvasElement> {
  const bitmap = await fileToImageBitmap(file)
  try {
    const aspectRatio = getCropAspectRatio(cropPreset, bitmap.width, bitmap.height)
    const outputSize = cropPreset === 'original'
      ? fitWithin(bitmap.width, bitmap.height, maxEdge)
      : fitWithin(aspectRatio >= 1 ? maxEdge : maxEdge * aspectRatio, aspectRatio >= 1 ? maxEdge / aspectRatio : maxEdge, maxEdge)
    const size = {
      width: Math.max(1, Math.round(outputSize.width)),
      height: Math.max(1, Math.round(outputSize.height)),
    }
    const canvas = createCanvas(size.width, size.height)
    const ctx = get2dContext(canvas)
    if (cropPreset === 'original') {
      ctx.drawImage(bitmap, 0, 0, size.width, size.height)
    } else {
      drawImageCover(ctx, bitmap, bitmap.width, bitmap.height, size.width, size.height)
    }
    return canvas
  } finally {
    bitmap.close()
  }
}

function canvasToBlob(canvas: HTMLCanvasElement, quality: number): Promise<Blob> {
  return new Promise((resolve, reject) => {
    canvas.toBlob(
      (blob) => {
        if (blob) {
          resolve(blob)
          return
        }
        reject(new Error('Canvas toBlob returned null'))
      },
      'image/jpeg',
      quality / 100,
    )
  })
}

function applySaturation(r: number, g: number, b: number, amount: number): [number, number, number] {
  const gray = r * 0.299 + g * 0.587 + b * 0.114
  return [
    gray + (r - gray) * amount,
    gray + (g - gray) * amount,
    gray + (b - gray) * amount,
  ]
}

function applyContrast(value: number, contrast: number): number {
  const factor = (259 * (contrast + 255)) / (255 * (259 - contrast))
  return factor * (value - 128) + 128
}

function applyToneDetail(value: number, highlights: number, shadows: number): number {
  const normalized = value / 255
  const highlightMask = normalized * normalized
  const shadowMask = (1 - normalized) * (1 - normalized)
  return value - highlightMask * highlights * 1.15 + shadowMask * shadows * 1.25
}

function applyPreset(
  r: number,
  g: number,
  b: number,
  preset: PhotoFilterPreset,
  intensity: number,
): [number, number, number] {
  let pr = r
  let pg = g
  let pb = b
  if (preset === 'vivid') {
    pr = r * 1.05 + 7
    pg = g * 1.04 + 5
    pb = b * 1.02
  } else if (preset === 'film') {
    pr = r * 1.06 + 9
    pg = g * 1.01 + 2
    pb = b * 0.92 + 4
  } else if (preset === 'mono') {
    const gray = r * 0.299 + g * 0.587 + b * 0.114
    pr = gray
    pg = gray
    pb = gray
  } else {
    pr = r * 1.02 + 4
    pg = g * 1.02 + 4
    pb = b * 1.01 + 2
  }
  return [
    r + (pr - r) * intensity,
    g + (pg - g) * intensity,
    b + (pb - b) * intensity,
  ]
}

function adjustPixels(canvas: HTMLCanvasElement, options: PhotoStudioOptions): void {
  const ctx = get2dContext(canvas)
  const imageData = ctx.getImageData(0, 0, canvas.width, canvas.height)
  const { data } = imageData
  const presetAmount = options.filterIntensity / 100
  const exposureOffset = options.exposure * 1.8
  const contrastValue = options.contrast * 2
  const saturationAmount = 1 + options.saturation / 80
  const warmthOffset = options.warmth * 1.2
  const highlights = options.highlights
  const shadows = options.shadows

  for (let i = 0; i < data.length; i += 4) {
    let r = data[i] ?? 0
    let g = data[i + 1] ?? 0
    let b = data[i + 2] ?? 0

    ;[r, g, b] = applyPreset(r, g, b, options.filterPreset, presetAmount)
    r = applyContrast(r + exposureOffset + warmthOffset, contrastValue)
    g = applyContrast(g + exposureOffset, contrastValue)
    b = applyContrast(b + exposureOffset - warmthOffset, contrastValue)
    r = applyToneDetail(r, highlights, shadows)
    g = applyToneDetail(g, highlights, shadows)
    b = applyToneDetail(b, highlights, shadows)
    ;[r, g, b] = applySaturation(r, g, b, saturationAmount)

    data[i] = clampByte(r)
    data[i + 1] = clampByte(g)
    data[i + 2] = clampByte(b)
  }
  ctx.putImageData(imageData, 0, 0)
}

function skinLikelihood(r: number, g: number, b: number): number {
  const max = Math.max(r, g, b)
  const min = Math.min(r, g, b)
  const rg = r - g
  const rb = r - b
  const basicSkin =
    r > 72 &&
    g > 42 &&
    b > 28 &&
    max - min > 12 &&
    rg > -8 &&
    rb > 6 &&
    r > b
  if (!basicSkin) {
    return 0
  }
  const warmth = Math.min(1, Math.max(0, (rg + rb) / 95))
  const brightness = Math.min(1, Math.max(0, (r + g + b - 140) / 430))
  return Math.min(1, 0.45 + warmth * 0.35 + brightness * 0.2)
}

function applyBeauty(canvas: HTMLCanvasElement, options: PhotoStudioOptions): void {
  if (options.skinSmooth <= 0 && options.skinBright <= 0) {
    return
  }
  const ctx = get2dContext(canvas)
  const source = ctx.getImageData(0, 0, canvas.width, canvas.height)
  const blurCanvas = createCanvas(canvas.width, canvas.height)
  const blurCtx = get2dContext(blurCanvas)
  blurCtx.filter = `blur(${String(1 + Math.round(options.skinSmooth / 18))}px)`
  blurCtx.drawImage(canvas, 0, 0)
  blurCtx.filter = 'none'
  const blurred = blurCtx.getImageData(0, 0, canvas.width, canvas.height)
  const smoothAmount = Math.min(0.72, options.skinSmooth / 100)
  const brightOffset = options.skinBright * 0.9

  for (let i = 0; i < source.data.length; i += 4) {
    const r = source.data[i] ?? 0
    const g = source.data[i + 1] ?? 0
    const b = source.data[i + 2] ?? 0
    const mask = skinLikelihood(r, g, b)
    if (mask <= 0) {
      continue
    }
    const blend = smoothAmount * mask
    source.data[i] = clampByte(r * (1 - blend) + (blurred.data[i] ?? r) * blend + brightOffset * mask)
    source.data[i + 1] = clampByte(
      g * (1 - blend) + (blurred.data[i + 1] ?? g) * blend + brightOffset * mask,
    )
    source.data[i + 2] = clampByte(
      b * (1 - blend) + (blurred.data[i + 2] ?? b) * blend + brightOffset * 0.65 * mask,
    )
  }
  ctx.putImageData(source, 0, 0)
}

function colorDistanceSq(data: Uint8ClampedArray, index: number, color: [number, number, number]): number {
  const dr = (data[index] ?? 0) - color[0]
  const dg = (data[index + 1] ?? 0) - color[1]
  const db = (data[index + 2] ?? 0) - color[2]
  return dr * dr + dg * dg + db * db
}

function estimateBackgroundColor(data: Uint8ClampedArray, width: number, height: number): [number, number, number] {
  const sampleSize = Math.max(4, Math.min(18, Math.floor(Math.min(width, height) * 0.035)))
  let r = 0
  let g = 0
  let b = 0
  let count = 0
  const corners: Array<[number, number]> = [
    [0, 0],
    [width - sampleSize, 0],
    [0, height - sampleSize],
    [width - sampleSize, height - sampleSize],
  ]
  for (const [startX, startY] of corners) {
    for (let y = startY; y < startY + sampleSize; y += 1) {
      for (let x = startX; x < startX + sampleSize; x += 1) {
        const idx = (y * width + x) * 4
        r += data[idx] ?? 0
        g += data[idx + 1] ?? 0
        b += data[idx + 2] ?? 0
        count += 1
      }
    }
  }
  return [
    Math.round(r / count),
    Math.round(g / count),
    Math.round(b / count),
  ]
}

function buildBackgroundMask(data: Uint8ClampedArray, width: number, height: number): Uint8Array {
  const bg = estimateBackgroundColor(data, width, height)
  const tolerance = 68
  const toleranceSq = tolerance * tolerance
  const total = width * height
  const mask = new Uint8Array(total)
  const queue = new Int32Array(total)
  let head = 0
  let tail = 0

  function enqueue(pixelIndex: number): void {
    if (mask[pixelIndex] !== 0) {
      return
    }
    const dataIndex = pixelIndex * 4
    if (colorDistanceSq(data, dataIndex, bg) > toleranceSq) {
      return
    }
    mask[pixelIndex] = 1
    queue[tail] = pixelIndex
    tail += 1
  }

  for (let x = 0; x < width; x += 1) {
    enqueue(x)
    enqueue((height - 1) * width + x)
  }
  for (let y = 0; y < height; y += 1) {
    enqueue(y * width)
    enqueue(y * width + width - 1)
  }

  while (head < tail) {
    const pixel = queue[head]!
    head += 1
    const x = pixel % width
    const y = Math.floor(pixel / width)
    if (x > 0) enqueue(pixel - 1)
    if (x < width - 1) enqueue(pixel + 1)
    if (y > 0) enqueue(pixel - width)
    if (y < height - 1) enqueue(pixel + width)
  }

  return mask
}

function replaceIdPhotoBackground(
  canvas: HTMLCanvasElement,
  background: Exclude<IdPhotoBackground, 'original'>,
  mask?: Uint8Array,
): void {
  const ctx = get2dContext(canvas)
  const imageData = ctx.getImageData(0, 0, canvas.width, canvas.height)
  const backgroundMask = mask ?? buildBackgroundMask(imageData.data, canvas.width, canvas.height)
  const target = BACKGROUND_COLORS[background]

  for (let i = 0; i < backgroundMask.length; i += 1) {
    if (backgroundMask[i] === 0) {
      continue
    }
    const idx = i * 4
    imageData.data[idx] = target[0]
    imageData.data[idx + 1] = target[1]
    imageData.data[idx + 2] = target[2]
    imageData.data[idx + 3] = 255
  }
  ctx.putImageData(imageData, 0, 0)
}

function applyPortraitEffect(canvas: HTMLCanvasElement, effect: PortraitEffect): void {
  if (effect === 'none') {
    return
  }
  const ctx = get2dContext(canvas)
  const imageData = ctx.getImageData(0, 0, canvas.width, canvas.height)
  const mask = buildBackgroundMask(imageData.data, canvas.width, canvas.height)
  const sourceCanvas = createCanvas(canvas.width, canvas.height)
  const sourceCtx = get2dContext(sourceCanvas)
  sourceCtx.putImageData(imageData, 0, 0)
  const effectCanvas = createCanvas(canvas.width, canvas.height)
  const effectCtx = get2dContext(effectCanvas)

  if (effect === 'backgroundBlur' || effect === 'softFocus') {
    effectCtx.filter = effect === 'softFocus' ? 'blur(8px) brightness(1.05)' : 'blur(12px)'
    effectCtx.drawImage(sourceCanvas, 0, 0)
    effectCtx.filter = 'none'
  } else {
    effectCtx.filter = 'brightness(0.72) saturate(0.86)'
    effectCtx.drawImage(sourceCanvas, 0, 0)
    effectCtx.filter = 'none'
  }

  const effected = effectCtx.getImageData(0, 0, canvas.width, canvas.height)
  for (let i = 0; i < mask.length; i += 1) {
    if (mask[i] === 0) {
      continue
    }
    const idx = i * 4
    imageData.data[idx] = effected.data[idx] ?? imageData.data[idx]!
    imageData.data[idx + 1] = effected.data[idx + 1] ?? imageData.data[idx + 1]!
    imageData.data[idx + 2] = effected.data[idx + 2] ?? imageData.data[idx + 2]!
  }
  ctx.putImageData(imageData, 0, 0)
}

function applySharpen(canvas: HTMLCanvasElement, amount: number): void {
  if (amount <= 0) {
    return
  }
  const ctx = get2dContext(canvas)
  const source = ctx.getImageData(0, 0, canvas.width, canvas.height)
  const blurCanvas = createCanvas(canvas.width, canvas.height)
  const blurCtx = get2dContext(blurCanvas)
  blurCtx.filter = 'blur(1px)'
  blurCtx.drawImage(canvas, 0, 0)
  blurCtx.filter = 'none'
  const blurred = blurCtx.getImageData(0, 0, canvas.width, canvas.height)
  const strength = Math.min(1.1, amount / 100)

  for (let i = 0; i < source.data.length; i += 4) {
    source.data[i] = clampByte((source.data[i] ?? 0) + ((source.data[i] ?? 0) - (blurred.data[i] ?? 0)) * strength)
    source.data[i + 1] = clampByte(
      (source.data[i + 1] ?? 0) + ((source.data[i + 1] ?? 0) - (blurred.data[i + 1] ?? 0)) * strength,
    )
    source.data[i + 2] = clampByte(
      (source.data[i + 2] ?? 0) + ((source.data[i + 2] ?? 0) - (blurred.data[i + 2] ?? 0)) * strength,
    )
  }
  ctx.putImageData(source, 0, 0)
}

function seededNoise(seed: number): number {
  const x = Math.sin(seed * 12.9898) * 43758.5453
  return x - Math.floor(x)
}

function applyFinishing(canvas: HTMLCanvasElement, options: PhotoStudioOptions): void {
  if (options.grain <= 0 && options.vignette <= 0) {
    return
  }
  const ctx = get2dContext(canvas)
  const imageData = ctx.getImageData(0, 0, canvas.width, canvas.height)
  const cx = canvas.width / 2
  const cy = canvas.height / 2
  const maxDistance = Math.sqrt(cx * cx + cy * cy)
  const grainStrength = options.grain * 0.55
  const vignetteStrength = options.vignette / 100

  for (let y = 0; y < canvas.height; y += 1) {
    for (let x = 0; x < canvas.width; x += 1) {
      const idx = (y * canvas.width + x) * 4
      const distance = Math.sqrt((x - cx) ** 2 + (y - cy) ** 2) / maxDistance
      const vignette = 1 - Math.max(0, distance - 0.35) * vignetteStrength * 0.95
      const noise = options.grain > 0 ? (seededNoise(idx + canvas.width * 17) - 0.5) * grainStrength : 0
      imageData.data[idx] = clampByte(((imageData.data[idx] ?? 0) + noise) * vignette)
      imageData.data[idx + 1] = clampByte(((imageData.data[idx + 1] ?? 0) + noise) * vignette)
      imageData.data[idx + 2] = clampByte(((imageData.data[idx + 2] ?? 0) + noise) * vignette)
    }
  }
  ctx.putImageData(imageData, 0, 0)
}

function applyIdPhotoCanvas(canvas: HTMLCanvasElement, cropPreset: CropPreset): HTMLCanvasElement {
  if (cropPreset !== 'idOneInch' && cropPreset !== 'idTwoInch') {
    return canvas
  }
  const size = ID_PHOTO_SIZES[cropPreset]
  const output = createCanvas(size.width, size.height)
  const ctx = get2dContext(output)
  drawImageCover(ctx, canvas, canvas.width, canvas.height, size.width, size.height)
  return output
}

export async function createImageThumbnail(file: File, maxEdge = 320): Promise<ThumbnailResult> {
  const canvas = await drawImageToCanvas(file, maxEdge)
  const blob = await canvasToBlob(canvas, 82)
  return {
    url: URL.createObjectURL(blob),
    width: canvas.width,
    height: canvas.height,
  }
}

export async function processPhoto(file: File, options: PhotoStudioOptions): Promise<Blob> {
  let canvas = await drawImageToCanvas(file, options.maxEdge, options.cropPreset)
  adjustPixels(canvas, options)
  applyBeauty(canvas, options)
  applyPortraitEffect(canvas, options.portraitEffect)
  if (options.background !== 'original') {
    replaceIdPhotoBackground(canvas, options.background)
  }
  applySharpen(canvas, options.sharpen)
  applyFinishing(canvas, options)
  canvas = applyIdPhotoCanvas(canvas, options.cropPreset)
  return canvasToBlob(canvas, options.outputQuality)
}

export function getPhotoOutputName(fileName: string, suffix = 'edited'): string {
  const nameWithoutExt = fileName.replace(/\.[^.]+$/, '')
  return `${nameWithoutExt}-${suffix}.jpg`
}
