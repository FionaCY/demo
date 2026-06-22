import { ref, computed } from 'vue'
import { defineStore } from 'pinia'
import type { VideoSourceType } from '@/types/surveillance'

export const useVideoSourceStore = defineStore('videoSource', () => {
  const sourceType = ref<VideoSourceType>('none')
  const stream = ref<MediaStream | null>(null)
  const objectUrl = ref<string | null>(null)
  const videoWidth = ref(0)
  const videoHeight = ref(0)
  const errorCode = ref<string | null>(null)

  const isActive = computed(() => sourceType.value !== 'none')

  async function startWebcam(): Promise<void> {
    await stopCurrentSource()
    errorCode.value = null
    try {
      const mediaStream = await navigator.mediaDevices.getUserMedia({
        video: { width: { ideal: 1280 }, height: { ideal: 720 } },
        audio: false,
      })
      stream.value = mediaStream
      sourceType.value = 'webcam'
    } catch (error: unknown) {
      const err = error as DOMException
      if (err.name === 'NotAllowedError') {
        errorCode.value = 'permissionDenied'
      } else if (err.name === 'NotFoundError' || err.name === 'OverconstrainedError') {
        errorCode.value = 'noCamera'
      } else {
        errorCode.value = 'videoError'
      }
      console.error('Webcam access failed', error)
    }
  }

  function loadFile(file: File): void {
    stopCurrentSource()
    errorCode.value = null
    const url = URL.createObjectURL(file)
    objectUrl.value = url
    sourceType.value = 'file'
  }

  function stopCurrentSource(): void {
    if (stream.value) {
      stream.value.getTracks().forEach((track) => track.stop())
      stream.value = null
    }
    if (objectUrl.value) {
      URL.revokeObjectURL(objectUrl.value)
      objectUrl.value = null
    }
    sourceType.value = 'none'
    videoWidth.value = 0
    videoHeight.value = 0
  }

  function updateDimensions(width: number, height: number): void {
    videoWidth.value = width
    videoHeight.value = height
  }

  function reset(): void {
    stopCurrentSource()
    errorCode.value = null
  }

  return {
    sourceType,
    stream,
    objectUrl,
    videoWidth,
    videoHeight,
    errorCode,
    isActive,
    startWebcam,
    loadFile,
    stopCurrentSource,
    updateDimensions,
    reset,
  }
})
