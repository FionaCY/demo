import { ref } from 'vue'
import { resizeImage, cropImage } from '@/utils/imageProcessor'
import type { CropRect } from '@/utils/imageCropGeometry'

export interface PresetSize {
  width: number
  height: number
  labelKey: 'preset128' | 'preset300' | 'preset1080' | 'preset1920'
}

export const IMAGE_RESIZE_PRESETS: PresetSize[] = [
  { width: 128, height: 128, labelKey: 'preset128' },
  { width: 300, height: 200, labelKey: 'preset300' },
  { width: 1080, height: 1080, labelKey: 'preset1080' },
  { width: 1920, height: 1080, labelKey: 'preset1920' },
]

export function useImageResizer() {
  const toolMode = ref<'resize' | 'crop'>('resize')
  const sizeInputMode = ref<'pixel' | 'percent'>('pixel')
  const targetWidth = ref(800)
  const targetHeight = ref(600)
  const scalePercent = ref(100)
  const keepAspectRatio = ref(true)

  function getPresetLabel(labelKey: PresetSize['labelKey']): string {
    switch (labelKey) {
      case 'preset128':
        return '头像 128×128'
      case 'preset300':
        return '缩略图 300×200'
      case 'preset1080':
        return '社交媒体 1080×1080'
      case 'preset1920':
        return '全高清 1920×1080'
      default:
        return ''
    }
  }

  function handlePreset(preset: PresetSize): void {
    targetWidth.value = preset.width
    targetHeight.value = preset.height
    sizeInputMode.value = 'pixel'
  }

  async function processCropFile(file: File, cropRect: CropRect): Promise<Blob> {
    return cropImage(file, {
      x: Math.max(0, Math.round(cropRect.x)),
      y: Math.max(0, Math.round(cropRect.y)),
      width: Math.max(1, Math.round(cropRect.width)),
      height: Math.max(1, Math.round(cropRect.height)),
    })
  }

  async function processOneFile(file: File): Promise<Blob> {
    const bitmap = await createImageBitmap(file)
    try {
      if (toolMode.value === 'crop') {
        return processCropFile(file, {
          x: 0,
          y: 0,
          width: bitmap.width,
          height: bitmap.height,
        })
      }
      let w = Math.max(1, Math.round(targetWidth.value))
      let h = Math.max(1, Math.round(targetHeight.value))
      if (sizeInputMode.value === 'percent') {
        const pct = Math.min(200, Math.max(1, scalePercent.value))
        w = Math.max(1, Math.round((bitmap.width * pct) / 100))
        h = Math.max(1, Math.round((bitmap.height * pct) / 100))
      }
      return resizeImage(file, {
        width: w,
        height: h,
        keepAspectRatio: keepAspectRatio.value,
      })
    } finally {
      bitmap.close()
    }
  }

  return {
    toolMode,
    sizeInputMode,
    targetWidth,
    targetHeight,
    scalePercent,
    keepAspectRatio,
    getPresetLabel,
    handlePreset,
    processOneFile,
    processCropFile,
  }
}
