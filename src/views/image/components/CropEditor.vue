<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, ref, watch } from 'vue'
import {
  centerCropRect,
  clampCropRect,
  createMaxCropRect,
  moveCropRect,
  resizeCropRect,
  scaleRect,
  type CropHandle,
  type CropRect,
} from '@/utils/imageCropGeometry'

type RatioPreset = 'free' | 'original' | '1:1' | '4:3' | '16:9' | '9:16'
type PointerMode = 'move' | 'resize'

interface CropEditorProps {
  file: File
  targetWidth: number
  targetHeight: number
  disabled?: boolean
}

interface DragState {
  mode: PointerMode
  handle: CropHandle | null
  startX: number
  startY: number
  startRect: CropRect
}

const props = defineProps<CropEditorProps>()

const emit = defineEmits<{
  cropChange: [rect: CropRect]
  targetChange: [size: { width: number; height: number }]
}>()

const imageUrl = ref('')
const imageNaturalWidth = ref(0)
const imageNaturalHeight = ref(0)
const imageDisplayWidth = ref(0)
const imageDisplayHeight = ref(0)
const cropRect = ref<CropRect>({ x: 0, y: 0, width: 1, height: 1 })
const ratioPreset = ref<RatioPreset>('free')
const dragState = ref<DragState | null>(null)
const isSyncingTargetFromEditor = ref(false)
const previewCanvasRef = ref<HTMLCanvasElement | null>(null)
const sourceImageRef = ref<HTMLImageElement | null>(null)

const ratioOptions: Array<{ value: RatioPreset; label: string }> = [
  { value: 'free', label: '自由' },
  { value: 'original', label: '原图' },
  { value: '1:1', label: '1:1' },
  { value: '4:3', label: '4:3' },
  { value: '16:9', label: '16:9' },
  { value: '9:16', label: '9:16' },
]

const activeRatio = computed(() => {
  if (ratioPreset.value === 'free') return null
  if (ratioPreset.value === 'original') {
    return imageNaturalWidth.value / imageNaturalHeight.value
  }
  const [width = 1, height = 1] = ratioPreset.value.split(':').map(Number)
  return width / height
})

const displayScale = computed(() => {
  if (!imageNaturalWidth.value || !imageDisplayWidth.value) return 1
  return imageDisplayWidth.value / imageNaturalWidth.value
})

const displayCropRect = computed(() => scaleRect(cropRect.value, displayScale.value))
const hasImageSize = computed(() => imageNaturalWidth.value > 0 && imageNaturalHeight.value > 0)

function revokeImageUrl(): void {
  if (imageUrl.value) URL.revokeObjectURL(imageUrl.value)
  imageUrl.value = ''
}

function emitCrop(): void {
  emit('cropChange', cropRect.value)
  isSyncingTargetFromEditor.value = true
  emit('targetChange', {
    width: cropRect.value.width,
    height: cropRect.value.height,
  })
  nextTick(() => {
    isSyncingTargetFromEditor.value = false
  })
}

function drawPreview(): void {
  nextTick(() => {
    const canvas = previewCanvasRef.value
    const img = sourceImageRef.value
    if (!canvas || !img || !hasImageSize.value) return

    const rect = cropRect.value
    const maxPreviewWidth = 360
    const previewScale = Math.min(1, maxPreviewWidth / rect.width)
    canvas.width = Math.max(1, Math.round(rect.width * previewScale))
    canvas.height = Math.max(1, Math.round(rect.height * previewScale))

    const ctx = canvas.getContext('2d')
    if (!ctx) return
    ctx.clearRect(0, 0, canvas.width, canvas.height)
    ctx.drawImage(
      img,
      rect.x,
      rect.y,
      rect.width,
      rect.height,
      0,
      0,
      canvas.width,
      canvas.height,
    )
  })
}

function applyCropRect(rect: CropRect): void {
  cropRect.value = rect
  emitCrop()
  drawPreview()
}

function resetToCenteredSelection(): void {
  if (!hasImageSize.value) return
  applyCropRect(
    centerCropRect(
      imageNaturalWidth.value,
      imageNaturalHeight.value,
      props.targetWidth,
      props.targetHeight,
    ),
  )
}

function maximizeSelection(): void {
  if (!hasImageSize.value) return
  applyCropRect(
    createMaxCropRect(
      imageNaturalWidth.value,
      imageNaturalHeight.value,
      activeRatio.value,
    ),
  )
}

function centerSelection(): void {
  if (!hasImageSize.value) return
  applyCropRect(
    centerCropRect(
      imageNaturalWidth.value,
      imageNaturalHeight.value,
      cropRect.value.width,
      cropRect.value.height,
    ),
  )
}

function updateDisplaySize(): void {
  const img = sourceImageRef.value
  if (!img) return
  const rect = img.getBoundingClientRect()
  imageDisplayWidth.value = Math.round(rect.width)
  imageDisplayHeight.value = Math.round(rect.height)
}

function handleImageLoad(event: Event): void {
  const img = event.target as HTMLImageElement
  imageNaturalWidth.value = img.naturalWidth
  imageNaturalHeight.value = img.naturalHeight
  updateDisplaySize()
  resetToCenteredSelection()
}

function selectRatio(value: RatioPreset): void {
  ratioPreset.value = value
  maximizeSelection()
}

function startMove(event: PointerEvent): void {
  if (props.disabled) return
  ;(event.currentTarget as HTMLElement).setPointerCapture(event.pointerId)
  dragState.value = {
    mode: 'move',
    handle: null,
    startX: event.clientX,
    startY: event.clientY,
    startRect: cropRect.value,
  }
}

function startResize(handle: CropHandle, event: PointerEvent): void {
  if (props.disabled) return
  event.stopPropagation()
  ;(event.currentTarget as HTMLElement).setPointerCapture(event.pointerId)
  dragState.value = {
    mode: 'resize',
    handle,
    startX: event.clientX,
    startY: event.clientY,
    startRect: cropRect.value,
  }
}

function handlePointerMove(event: PointerEvent): void {
  const state = dragState.value
  if (!state || props.disabled) return

  const scale = displayScale.value || 1
  const deltaX = (event.clientX - state.startX) / scale
  const deltaY = (event.clientY - state.startY) / scale

  if (state.mode === 'move') {
    applyCropRect(
      moveCropRect(
        state.startRect,
        deltaX,
        deltaY,
        imageNaturalWidth.value,
        imageNaturalHeight.value,
      ),
    )
    return
  }

  if (!state.handle) return
  const nextWidth = state.handle.includes('w')
    ? state.startRect.width - deltaX
    : state.handle.includes('e')
      ? state.startRect.width + deltaX
      : state.startRect.width
  const nextHeight = state.handle.includes('n')
    ? state.startRect.height - deltaY
    : state.handle.includes('s')
      ? state.startRect.height + deltaY
      : state.startRect.height

  applyCropRect(
    resizeCropRect(
      state.startRect,
      state.handle,
      nextWidth,
      nextHeight,
      imageNaturalWidth.value,
      imageNaturalHeight.value,
      activeRatio.value,
    ),
  )
}

function handlePointerUp(): void {
  dragState.value = null
}

function handleWindowResize(): void {
  updateDisplaySize()
  drawPreview()
}

watch(
  () => props.file,
  (file) => {
    revokeImageUrl()
    imageNaturalWidth.value = 0
    imageNaturalHeight.value = 0
    imageDisplayWidth.value = 0
    imageDisplayHeight.value = 0
    cropRect.value = { x: 0, y: 0, width: 1, height: 1 }
    ratioPreset.value = 'free'
    imageUrl.value = URL.createObjectURL(file)
  },
  { immediate: true },
)

watch(
  () => [props.targetWidth, props.targetHeight] as const,
  ([width, height]) => {
    if (!hasImageSize.value || dragState.value || isSyncingTargetFromEditor.value) return
    cropRect.value = clampCropRect(
      centerCropRect(imageNaturalWidth.value, imageNaturalHeight.value, width, height),
      imageNaturalWidth.value,
      imageNaturalHeight.value,
    )
    emitCrop()
    drawPreview()
  },
)

window.addEventListener('resize', handleWindowResize)

onBeforeUnmount(() => {
  window.removeEventListener('resize', handleWindowResize)
  revokeImageUrl()
})
</script>

<template>
  <section class="crop-editor">
    <div class="crop-editor__toolbar">
      <div class="crop-editor__ratio-group" aria-label="裁剪比例">
        <button
          v-for="option in ratioOptions"
          :key="option.value"
          class="crop-editor__ratio"
          :class="{ 'crop-editor__ratio--active': ratioPreset === option.value }"
          type="button"
          :disabled="disabled"
          @click="selectRatio(option.value)"
        >
          {{ option.label }}
        </button>
      </div>
      <div class="crop-editor__actions">
        <button type="button" class="crop-editor__action" :disabled="disabled" @click="centerSelection">
          {{ '居中' }}
        </button>
        <button type="button" class="crop-editor__action" :disabled="disabled" @click="maximizeSelection">
          {{ '最大化' }}
        </button>
        <button type="button" class="crop-editor__action" :disabled="disabled" @click="resetToCenteredSelection">
          {{ '重置选区' }}
        </button>
      </div>
    </div>

    <div class="crop-editor__workspace">
      <div class="crop-editor__stage">
        <div
          class="crop-editor__image-wrap"
          :class="{ 'crop-editor__image-wrap--ready': imageDisplayWidth > 0 }"
          :style="imageDisplayWidth > 0 ? { width: `${imageDisplayWidth}px`, height: `${imageDisplayHeight}px` } : undefined"
          @pointermove="handlePointerMove"
          @pointerup="handlePointerUp"
          @pointercancel="handlePointerUp"
        >
          <img
            ref="sourceImageRef"
            class="crop-editor__image"
            :src="imageUrl"
            alt=""
            draggable="false"
            @load="handleImageLoad"
          />
          <div
            v-if="hasImageSize"
            class="crop-editor__box"
            :style="{
              left: `${displayCropRect.x}px`,
              top: `${displayCropRect.y}px`,
              width: `${displayCropRect.width}px`,
              height: `${displayCropRect.height}px`,
            }"
            @pointerdown="startMove"
          >
            <span class="crop-editor__grid crop-editor__grid--v crop-editor__grid--one-v" />
            <span class="crop-editor__grid crop-editor__grid--v crop-editor__grid--two-v" />
            <span class="crop-editor__grid crop-editor__grid--h crop-editor__grid--one-h" />
            <span class="crop-editor__grid crop-editor__grid--h crop-editor__grid--two-h" />
            <button
              v-for="handle in (['nw', 'n', 'ne', 'e', 'se', 's', 'sw', 'w'] as CropHandle[])"
              :key="handle"
              type="button"
              class="crop-editor__handle"
              :class="`crop-editor__handle--${handle}`"
              :aria-label="`调整 ${handle}`"
              @pointerdown="startResize(handle, $event)"
            />
          </div>
        </div>
      </div>

      <aside class="crop-editor__preview">
        <span class="crop-editor__label">{{ '效果预览' }}</span>
        <canvas ref="previewCanvasRef" class="crop-editor__canvas" />
        <dl class="crop-editor__meta">
          <div>
            <dt>{{ '原图' }}</dt>
            <dd>{{ imageNaturalWidth }}×{{ imageNaturalHeight }}</dd>
          </div>
          <div>
            <dt>{{ '选区' }}</dt>
            <dd>{{ cropRect.width }}×{{ cropRect.height }}</dd>
          </div>
          <div>
            <dt>{{ '坐标' }}</dt>
            <dd>{{ cropRect.x }}, {{ cropRect.y }}</dd>
          </div>
        </dl>
      </aside>
    </div>
  </section>
</template>

<style scoped>
.crop-editor {
  display: flex;
  flex-direction: column;
  gap: 1rem;
}

.crop-editor__toolbar,
.crop-editor__actions,
.crop-editor__ratio-group {
  display: flex;
  flex-wrap: wrap;
  gap: 0.5rem;
}

.crop-editor__toolbar {
  justify-content: space-between;
}

.crop-editor__ratio,
.crop-editor__action {
  padding: 0.4rem 0.7rem;
  border: 1px solid var(--color-border);
  border-radius: var(--radius-sm);
  background: var(--color-card-bg);
  color: var(--color-text);
  cursor: pointer;
  font-size: 0.8125rem;
}

.crop-editor__ratio--active {
  border-color: var(--color-primary);
  color: var(--color-primary);
}

.crop-editor__ratio:disabled,
.crop-editor__action:disabled {
  cursor: not-allowed;
  opacity: 0.6;
}

.crop-editor__workspace {
  display: grid;
  grid-template-columns: minmax(0, 1fr) minmax(16rem, 22rem);
  gap: 1rem;
}

.crop-editor__stage {
  min-height: 22rem;
  overflow: auto;
  padding: 1rem;
  border: 1px solid var(--color-border);
  border-radius: var(--radius-md);
  background: var(--color-bg);
}

.crop-editor__image-wrap {
  position: relative;
  max-width: 100%;
  margin: 0 auto;
}

.crop-editor__image-wrap--ready {
  max-width: none;
}

.crop-editor__image {
  display: block;
  max-width: 100%;
  max-height: 34rem;
  object-fit: contain;
  user-select: none;
}

.crop-editor__box {
  position: absolute;
  border: 2px solid var(--color-primary);
  box-shadow: 0 0 0 9999px rgba(0, 0, 0, 0.45);
  cursor: move;
  touch-action: none;
}

.crop-editor__grid {
  position: absolute;
  background: rgba(255, 255, 255, 0.72);
  pointer-events: none;
}

.crop-editor__grid--v {
  top: 0;
  bottom: 0;
  width: 1px;
}

.crop-editor__grid--h {
  left: 0;
  right: 0;
  height: 1px;
}

.crop-editor__grid--one-v {
  left: 33.333%;
}

.crop-editor__grid--two-v {
  left: 66.666%;
}

.crop-editor__grid--one-h {
  top: 33.333%;
}

.crop-editor__grid--two-h {
  top: 66.666%;
}

.crop-editor__handle {
  position: absolute;
  width: 0.85rem;
  height: 0.85rem;
  padding: 0;
  border: 2px solid #fff;
  border-radius: 999px;
  background: var(--color-primary);
  touch-action: none;
}

.crop-editor__handle--nw {
  top: -0.425rem;
  left: -0.425rem;
  cursor: nwse-resize;
}

.crop-editor__handle--n {
  top: -0.425rem;
  left: calc(50% - 0.425rem);
  cursor: ns-resize;
}

.crop-editor__handle--ne {
  top: -0.425rem;
  right: -0.425rem;
  cursor: nesw-resize;
}

.crop-editor__handle--e {
  top: calc(50% - 0.425rem);
  right: -0.425rem;
  cursor: ew-resize;
}

.crop-editor__handle--se {
  right: -0.425rem;
  bottom: -0.425rem;
  cursor: nwse-resize;
}

.crop-editor__handle--s {
  bottom: -0.425rem;
  left: calc(50% - 0.425rem);
  cursor: ns-resize;
}

.crop-editor__handle--sw {
  bottom: -0.425rem;
  left: -0.425rem;
  cursor: nesw-resize;
}

.crop-editor__handle--w {
  top: calc(50% - 0.425rem);
  left: -0.425rem;
  cursor: ew-resize;
}

.crop-editor__preview {
  display: flex;
  flex-direction: column;
  gap: 0.75rem;
}

.crop-editor__label {
  color: var(--color-text-secondary);
  font-size: 0.875rem;
  font-weight: 500;
}

.crop-editor__canvas {
  width: 100%;
  max-height: 18rem;
  border: 1px solid var(--color-border);
  border-radius: var(--radius-md);
  background: var(--color-bg);
  object-fit: contain;
}

.crop-editor__meta {
  display: grid;
  gap: 0.5rem;
  margin: 0;
}

.crop-editor__meta div {
  display: flex;
  justify-content: space-between;
  gap: 1rem;
  color: var(--color-text-secondary);
  font-size: 0.8125rem;
}

.crop-editor__meta dt,
.crop-editor__meta dd {
  margin: 0;
}

@media (max-width: 860px) {
  .crop-editor__workspace {
    grid-template-columns: 1fr;
  }
}
</style>
