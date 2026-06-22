import { ref, computed, watch, onUnmounted, shallowRef } from 'vue'
import { useI18n } from 'vue-i18n'
import { useBatchProcessing } from '@/hooks/useBatchProcessing'
import { useFileDownload } from '@/hooks/useFileDownload'
import { addWatermark, getOutputFileName } from '@/utils/imageProcessor'
import type { FileProcessingResult } from '@/types/toolkit'
import type { ImageOutputFormat, WatermarkOptions, WatermarkPosition } from '@/types/image'

const PREVIEW_DEBOUNCE_MS = 220
const WATERMARK_ZIP_NAME = 'watermarked-images.zip'
const WATERMARK_LOGO_INPUT_ID = 'watermark-logo-file'

const POSITIONS: WatermarkPosition[] = [
  'top-left',
  'top-center',
  'top-right',
  'middle-left',
  'center',
  'middle-right',
  'bottom-left',
  'bottom-center',
  'bottom-right',
  'tiled',
]

export function useImageWatermark() {
  const { t } = useI18n()
  const { downloadBlob, downloadAsZip } = useFileDownload()

  const selectedFiles = ref<File[]>([])
  const watermarkMode = ref<'text' | 'image'>('text')
  const textContent = ref('')
  const fontSize = ref(24)
  const fontColor = ref('#1a1a1a')
  const textOpacity = ref(50)
  const rotationDeg = ref(-30)
  const logoBlob = ref<Blob | null>(null)
  const logoScalePercent = ref(100)
  const imageOpacity = ref(50)
  const placement = ref<WatermarkPosition>('bottom-right')

  const previewUrl = shallowRef<string | null>(null)
  let previewTimer: ReturnType<typeof setTimeout> | undefined

  const {
    results,
    currentIndex,
    totalCount,
    status,
    isProcessing,
    isDone,
    successCount,
    processFiles,
    reset,
  } = useBatchProcessing<Blob>()

  const hasFiles = computed(() => selectedFiles.value.length > 0)

  function inferFormat(fileName: string): ImageOutputFormat {
    const ext = fileName.split('.').pop()?.toLowerCase() ?? 'jpeg'
    if (ext === 'png') return 'png'
    if (ext === 'webp') return 'webp'
    return 'jpeg'
  }

  function getPositionLabel(pos: WatermarkPosition): string {
    switch (pos) {
      case 'top-left':
        return t('ImageWatermark.posTopLeft')
      case 'top-center':
        return t('ImageWatermark.posTopCenter')
      case 'top-right':
        return t('ImageWatermark.posTopRight')
      case 'middle-left':
        return t('ImageWatermark.posMiddleLeft')
      case 'center':
        return t('ImageWatermark.posCenter')
      case 'middle-right':
        return t('ImageWatermark.posMiddleRight')
      case 'bottom-left':
        return t('ImageWatermark.posBottomLeft')
      case 'bottom-center':
        return t('ImageWatermark.posBottomCenter')
      case 'bottom-right':
        return t('ImageWatermark.posBottomRight')
      case 'tiled':
        return t('ImageWatermark.posTiled')
      default:
        return ''
    }
  }

  function buildOptions(): WatermarkOptions {
    if (watermarkMode.value === 'text') {
      return {
        type: 'text',
        text: textContent.value.trim() || ' ',
        fontSize: fontSize.value,
        fontColor: fontColor.value,
        opacity: textOpacity.value,
        rotation: rotationDeg.value,
        position: placement.value,
      }
    }
    const logo = logoBlob.value ?? new Blob()
    return {
      type: 'image',
      logoBlob: logo,
      logoSize: logoScalePercent.value,
      opacity: imageOpacity.value,
      position: placement.value,
    }
  }

  function revokePreviewUrl(): void {
    if (previewUrl.value) {
      URL.revokeObjectURL(previewUrl.value)
      previewUrl.value = null
    }
  }

  async function refreshPreview(): Promise<void> {
    const file = selectedFiles.value[0]
    if (!file) {
      revokePreviewUrl()
      return
    }
    if (watermarkMode.value === 'text' && !textContent.value.trim()) {
      revokePreviewUrl()
      return
    }
    if (watermarkMode.value === 'image' && !logoBlob.value) {
      revokePreviewUrl()
      return
    }
    try {
      const blob = await addWatermark(file, buildOptions())
      revokePreviewUrl()
      previewUrl.value = URL.createObjectURL(blob)
    } catch (error) {
      console.error('Watermark preview failed', error)
      revokePreviewUrl()
    }
  }

  function schedulePreview(): void {
    if (previewTimer !== undefined) {
      clearTimeout(previewTimer)
    }
    previewTimer = setTimeout(() => {
      void refreshPreview()
    }, PREVIEW_DEBOUNCE_MS)
  }

  watch(
    [
      selectedFiles,
      watermarkMode,
      textContent,
      fontSize,
      fontColor,
      textOpacity,
      rotationDeg,
      logoBlob,
      logoScalePercent,
      imageOpacity,
      placement,
    ],
    () => {
      schedulePreview()
    },
    { deep: true },
  )

  onUnmounted(() => {
    if (previewTimer !== undefined) {
      clearTimeout(previewTimer)
    }
    revokePreviewUrl()
  })

  function handleFilesSelected(files: File[]): void {
    selectedFiles.value = files
    reset()
  }

  function handlePickLogo(): void {
    const el = document.getElementById(WATERMARK_LOGO_INPUT_ID)
    if (el instanceof HTMLInputElement) {
      el.click()
    }
  }

  function handleLogoChange(event: Event): void {
    if (!(event.target instanceof HTMLInputElement)) {
      return
    }
    const file = event.target.files?.[0]
    event.target.value = ''
    if (!file) {
      logoBlob.value = null
      return
    }
    void (async () => {
      try {
        logoBlob.value = new Blob([await file.arrayBuffer()], { type: file.type })
      } catch (error) {
        console.error('Failed to read logo file', error)
        logoBlob.value = null
      }
    })()
  }

  async function handleApply(): Promise<void> {
    if (watermarkMode.value === 'text' && !textContent.value.trim()) {
      return
    }
    if (watermarkMode.value === 'image' && !logoBlob.value) {
      return
    }
    const options = buildOptions()
    await processFiles(selectedFiles.value, async (file) => {
      return addWatermark(file, options)
    })
  }

  type DoneBlobResult = FileProcessingResult<Blob> & { result: Blob }

  function isDoneWithBlob(item: FileProcessingResult<Blob>): item is DoneBlobResult {
    return item.status === 'done' && item.result !== undefined
  }

  function handleDownloadSingle(index: number): void {
    const item = results.value[index]
    if (item?.result) {
      downloadBlob(item.result, getOutputFileName(item.fileName, inferFormat(item.fileName)))
    }
  }

  async function handleDownloadAll(): Promise<void> {
    const items = results.value.filter(isDoneWithBlob).map((r: DoneBlobResult) => ({
      fileName: getOutputFileName(r.fileName, inferFormat(r.fileName)),
      blob: r.result,
    }))
    if (items.length === 0) {
      return
    }
    try {
      await downloadAsZip(items, WATERMARK_ZIP_NAME)
    } catch (error) {
      console.error('Failed to zip watermarked images', error)
    }
  }

  function handleReset(): void {
    selectedFiles.value = []
    logoBlob.value = null
    reset()
    revokePreviewUrl()
  }

  return {
    WATERMARK_LOGO_INPUT_ID,
    POSITIONS,
    selectedFiles,
    watermarkMode,
    textContent,
    fontSize,
    fontColor,
    textOpacity,
    rotationDeg,
    logoBlob,
    logoScalePercent,
    imageOpacity,
    placement,
    previewUrl,
    results,
    currentIndex,
    totalCount,
    status,
    isProcessing,
    isDone,
    successCount,
    hasFiles,
    getPositionLabel,
    handleFilesSelected,
    handlePickLogo,
    handleLogoChange,
    handleApply,
    handleDownloadSingle,
    handleDownloadAll,
    handleReset,
  }
}
