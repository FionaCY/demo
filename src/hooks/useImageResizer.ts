import { ref } from 'vue'
import { useI18n } from 'vue-i18n'
import { resizeImage, cropImage } from '@/utils/imageProcessor'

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
  const { t } = useI18n()
  const toolMode = ref<'resize' | 'crop'>('resize')
  const sizeInputMode = ref<'pixel' | 'percent'>('pixel')
  const targetWidth = ref(800)
  const targetHeight = ref(600)
  const scalePercent = ref(100)
  const keepAspectRatio = ref(true)

  function getPresetLabel(labelKey: PresetSize['labelKey']): string {
    switch (labelKey) {
      case 'preset128':
        return t('ImageResizer.preset128')
      case 'preset300':
        return t('ImageResizer.preset300')
      case 'preset1080':
        return t('ImageResizer.preset1080')
      case 'preset1920':
        return t('ImageResizer.preset1920')
      default:
        return ''
    }
  }

  function handlePreset(preset: PresetSize): void {
    targetWidth.value = preset.width
    targetHeight.value = preset.height
    sizeInputMode.value = 'pixel'
  }

  async function processOneFile(file: File): Promise<Blob> {
    const bitmap = await createImageBitmap(file)
    try {
      if (toolMode.value === 'crop') {
        const tw = Math.max(1, Math.round(targetWidth.value))
        const th = Math.max(1, Math.round(targetHeight.value))
        const cropW = Math.min(tw, bitmap.width)
        const cropH = Math.min(th, bitmap.height)
        const sx = Math.max(0, Math.floor((bitmap.width - cropW) / 2))
        const sy = Math.max(0, Math.floor((bitmap.height - cropH) / 2))
        return cropImage(file, { x: sx, y: sy, width: cropW, height: cropH })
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
  }
}
