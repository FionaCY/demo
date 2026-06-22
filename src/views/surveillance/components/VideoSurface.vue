<template>
  <div
    ref="containerRef"
    class="video-surface relative overflow-hidden rounded-lg bg-black"
    :class="{ 'cursor-crosshair': isDrawingMode }"
  >
    <div
      class="video-surface__transform-wrapper absolute inset-0 overflow-hidden"
      :style="transformStyle"
    >
      <video
        ref="videoRef"
        class="video-surface__video h-full w-full object-contain"
        autoplay
        muted
        playsinline
        @loadedmetadata="handleLoadedMetadata"
        @error="handleVideoError"
      />
    </div>

    <div
      class="video-surface__overlay absolute inset-0"
      :style="{ pointerEvents: isDrawingMode ? 'auto' : 'none' }"
    >
      <slot
        :stage-width="stageWidth"
        :stage-height="stageHeight"
      />
    </div>
  </div>
</template>

<script setup lang="ts">
import { ref, watch, onMounted, onBeforeUnmount, computed } from 'vue'
import { useVideoSourceStore } from '@/stores/useVideoSourceStore'
import { usePtzDemoStore } from '@/stores/usePtzDemoStore'

interface VideoSurfaceProps {
  /** Whether the canvas is in polygon drawing mode */
  isDrawingMode?: boolean
}

withDefaults(defineProps<VideoSurfaceProps>(), {
  isDrawingMode: false,
})

const videoSourceStore = useVideoSourceStore()
const ptzStore = usePtzDemoStore()

const containerRef = ref<HTMLDivElement | null>(null)
const videoRef = ref<HTMLVideoElement | null>(null)
const stageWidth = ref(640)
const stageHeight = ref(480)

let resizeObserver: ResizeObserver | null = null

const transformStyle = computed(() => {
  const t = ptzStore.transform
  return {
    transform: `translate(${String(t.panX)}px, ${String(t.panY)}px) scale(${String(t.zoom)})`,
    transformOrigin: 'center center',
    transition: 'transform 300ms ease-out',
  }
})

function syncStageSize(): void {
  const container = containerRef.value
  if (!container) {
    return
  }
  stageWidth.value = container.clientWidth
  stageHeight.value = container.clientHeight
}

function handleLoadedMetadata(): void {
  const video = videoRef.value
  if (video) {
    videoSourceStore.updateDimensions(video.videoWidth, video.videoHeight)
  }
  syncStageSize()
}

function handleVideoError(): void {
  videoSourceStore.errorCode = 'videoError'
}

function bindVideoSource(): void {
  const video = videoRef.value
  if (!video) {
    return
  }
  if (videoSourceStore.sourceType === 'webcam' && videoSourceStore.stream) {
    video.srcObject = videoSourceStore.stream
  } else if (videoSourceStore.sourceType === 'file' && videoSourceStore.objectUrl) {
    video.srcObject = null
    video.src = videoSourceStore.objectUrl
  } else {
    video.srcObject = null
    video.removeAttribute('src')
    video.load()
  }
}

watch(
  () => [videoSourceStore.sourceType, videoSourceStore.stream, videoSourceStore.objectUrl] as const,
  () => {
    bindVideoSource()
  },
)

defineExpose({
  getVideoElement: () => videoRef.value,
})

onMounted(() => {
  syncStageSize()
  resizeObserver = new ResizeObserver(() => {
    syncStageSize()
  })
  if (containerRef.value) {
    resizeObserver.observe(containerRef.value)
  }
  bindVideoSource()
})

onBeforeUnmount(() => {
  resizeObserver?.disconnect()
})
</script>
