import { ref, computed } from 'vue'
import { defineStore } from 'pinia'
import type { MotionSensitivity, ZoneMotionScore, Zone } from '@/types/surveillance'

const SENSITIVITY_CONFIG: Record<MotionSensitivity, { threshold: number; scoreThreshold: number }> = {
  low: { threshold: 50, scoreThreshold: 0.06 },
  medium: { threshold: 30, scoreThreshold: 0.04 },
  high: { threshold: 15, scoreThreshold: 0.025 },
}

const MOTION_MAX_EDGE = 480
const DETECTION_INTERVAL_MS = 120

export const useMotionDetectionStore = defineStore('motionDetection', () => {
  const isEnabled = ref(false)
  const sensitivity = ref<MotionSensitivity>('medium')
  const zoneScores = ref<ZoneMotionScore[]>([])
  const globalScore = ref(0)
  const isMotionActive = ref(false)

  let worker: Worker | null = null
  let intervalId: ReturnType<typeof setInterval> | null = null
  let videoElement: HTMLVideoElement | null = null
  let offscreenCanvas: HTMLCanvasElement | null = null
  let offscreenCtx: CanvasRenderingContext2D | null = null
  let processWidth = 0
  let processHeight = 0
  let motionTimeoutId: ReturnType<typeof setTimeout> | null = null

  const sensitivityConfig = computed(() => SENSITIVITY_CONFIG[sensitivity.value])

  function createProcessCanvas(videoWidth: number, videoHeight: number): void {
    const scale = Math.min(MOTION_MAX_EDGE / Math.max(videoWidth, videoHeight), 1)
    processWidth = Math.round(videoWidth * scale)
    processHeight = Math.round(videoHeight * scale)
    offscreenCanvas = document.createElement('canvas')
    offscreenCanvas.width = processWidth
    offscreenCanvas.height = processHeight
    offscreenCtx = offscreenCanvas.getContext('2d', { willReadFrequently: true })
  }

  function rgbaToGray(imageData: ImageData): Uint8Array {
    const { data, width, height } = imageData
    const gray = new Uint8Array(width * height)
    for (let i = 0; i < gray.length; i += 1) {
      const offset = i * 4
      gray[i] = Math.round(
        (data[offset]! * 299 + data[offset + 1]! * 587 + data[offset + 2]! * 114) / 1000,
      )
    }
    return gray
  }

  function captureFrame(): void {
    if (!videoElement || !offscreenCtx || !offscreenCanvas || !worker) {
      return
    }
    if (videoElement.readyState < HTMLMediaElement.HAVE_CURRENT_DATA) {
      return
    }
    offscreenCtx.drawImage(videoElement, 0, 0, processWidth, processHeight)
    const imageData = offscreenCtx.getImageData(0, 0, processWidth, processHeight)
    const gray = rgbaToGray(imageData)
    const config = sensitivityConfig.value
    worker.postMessage(
      {
        type: 'frame',
        gray,
        threshold: config.threshold,
        scoreThreshold: config.scoreThreshold,
      },
      [gray.buffer],
    )
  }

  function handleWorkerMessage(event: MessageEvent): void {
    const msg = event.data as { type: string; zoneScores: ZoneMotionScore[]; globalScore: number }
    if (msg.type === 'result') {
      zoneScores.value = msg.zoneScores
      globalScore.value = msg.globalScore
      const hasMotion = msg.zoneScores.some((s: ZoneMotionScore) => s.isMotion)
      if (hasMotion) {
        isMotionActive.value = true
        if (motionTimeoutId !== null) {
          clearTimeout(motionTimeoutId)
        }
        motionTimeoutId = setTimeout(() => {
          isMotionActive.value = false
          motionTimeoutId = null
        }, 300)
      }
    }
  }

  function start(video: HTMLVideoElement, zones: Zone[]): void {
    if (worker) {
      stop()
    }
    videoElement = video
    createProcessCanvas(video.videoWidth || 1280, video.videoHeight || 720)

    worker = new Worker(
      new URL('../utils/surveillance/motionWorker.ts', import.meta.url),
      { type: 'module' },
    )
    worker.addEventListener('message', handleWorkerMessage)

    const flatZones = zones.map((z: Zone) => ({
      id: z.id,
      flatVertices: z.vertices.flatMap((v) => [
        Math.round(v.xRatio * processWidth),
        Math.round(v.yRatio * processHeight),
      ]),
    }))
    worker.postMessage({ type: 'setup', width: processWidth, height: processHeight, zones: flatZones })

    isEnabled.value = true
    intervalId = setInterval(captureFrame, DETECTION_INTERVAL_MS)
  }

  function updateZones(zones: Zone[]): void {
    if (!worker) {
      return
    }
    const flatZones = zones.map((z: Zone) => ({
      id: z.id,
      flatVertices: z.vertices.flatMap((v) => [
        Math.round(v.xRatio * processWidth),
        Math.round(v.yRatio * processHeight),
      ]),
    }))
    worker.postMessage({ type: 'updateZones', zones: flatZones, width: processWidth, height: processHeight })
  }

  function stop(): void {
    if (intervalId !== null) {
      clearInterval(intervalId)
      intervalId = null
    }
    if (motionTimeoutId !== null) {
      clearTimeout(motionTimeoutId)
      motionTimeoutId = null
    }
    if (worker) {
      worker.terminate()
      worker = null
    }
    videoElement = null
    offscreenCanvas = null
    offscreenCtx = null
    isEnabled.value = false
    zoneScores.value = []
    globalScore.value = 0
    isMotionActive.value = false
  }

  function reset(): void {
    stop()
    sensitivity.value = 'medium'
  }

  return {
    isEnabled,
    sensitivity,
    zoneScores,
    globalScore,
    isMotionActive,
    start,
    stop,
    updateZones,
    reset,
  }
})
