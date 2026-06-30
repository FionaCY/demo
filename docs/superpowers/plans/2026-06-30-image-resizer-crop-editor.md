# Image Resizer Crop Editor Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Replace centered-only image crop behavior with a first-image crop editor that supports drag resizing, ratio presets, live preview, and exact export.

**Architecture:** Crop geometry lives in pure helper functions that operate in original image pixels. A focused Vue crop editor component handles pointer interaction and emits a crop rectangle. `ImageResizer.vue` keeps batch resize unchanged and routes crop mode through the first selected file only.

**Tech Stack:** Vue 3 Composition API, TypeScript, Vitest, browser canvas APIs, existing `cropImage` utility.

---

## File Structure

- Create `src/utils/imageCropGeometry.ts`: pure rectangle helpers for clamping, centering, maximizing, ratio enforcement, and display scale conversion.
- Create `src/utils/imageCropGeometry.test.ts`: Vitest coverage for crop geometry and ratio constraints.
- Create `src/views/image/components/CropEditor.vue`: first-image crop workspace with pointer interaction, ratio controls, metadata, and live canvas preview.
- Modify `src/hooks/useImageResizer.ts`: add explicit crop rectangle support for crop mode while preserving resize behavior.
- Modify `src/views/image/ImageResizer.vue`: wire first-file crop editor into the existing upload, apply, progress, result, and download flow.

## Task 1: Crop Geometry Helpers

**Files:**
- Create: `src/utils/imageCropGeometry.ts`
- Test: `src/utils/imageCropGeometry.test.ts`

- [ ] **Step 1: Write geometry helper tests**

Create `src/utils/imageCropGeometry.test.ts` with:

```ts
import { describe, expect, it } from 'vitest'
import {
  centerCropRect,
  clampCropRect,
  createMaxCropRect,
  resizeCropRect,
  scaleRect,
} from './imageCropGeometry'

describe('imageCropGeometry', () => {
  it('creates a centered crop rectangle with requested size inside image bounds', () => {
    expect(centerCropRect(1000, 800, 400, 200)).toEqual({
      x: 300,
      y: 300,
      width: 400,
      height: 200,
    })
  })

  it('clamps crop rectangles to image bounds', () => {
    expect(clampCropRect({ x: 900, y: -20, width: 250, height: 300 }, 1000, 800)).toEqual({
      x: 750,
      y: 0,
      width: 250,
      height: 300,
    })
  })

  it('creates the largest centered rectangle for a fixed aspect ratio', () => {
    expect(createMaxCropRect(1600, 900, 1)).toEqual({
      x: 350,
      y: 0,
      width: 900,
      height: 900,
    })
  })

  it('resizes from the bottom-right handle without leaving image bounds', () => {
    expect(
      resizeCropRect(
        { x: 100, y: 100, width: 300, height: 200 },
        'se',
        900,
        700,
        1000,
        800,
        null,
      ),
    ).toEqual({
      x: 100,
      y: 100,
      width: 900,
      height: 700,
    })
  })

  it('preserves a fixed ratio while resizing from a corner', () => {
    expect(
      resizeCropRect(
        { x: 100, y: 100, width: 300, height: 200 },
        'se',
        520,
        520,
        1000,
        800,
        1,
      ),
    ).toEqual({
      x: 100,
      y: 100,
      width: 520,
      height: 520,
    })
  })

  it('scales a rectangle between original and displayed image space', () => {
    expect(scaleRect({ x: 200, y: 100, width: 400, height: 300 }, 0.5)).toEqual({
      x: 100,
      y: 50,
      width: 200,
      height: 150,
    })
  })
})
```

- [ ] **Step 2: Run test to verify it fails**

Run: `pnpm test:run src/utils/imageCropGeometry.test.ts`

Expected: FAIL because `src/utils/imageCropGeometry.ts` does not exist.

- [ ] **Step 3: Implement geometry helpers**

Create `src/utils/imageCropGeometry.ts` with:

```ts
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
```

- [ ] **Step 4: Run tests**

Run: `pnpm test:run src/utils/imageCropGeometry.test.ts`

Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add src/utils/imageCropGeometry.ts src/utils/imageCropGeometry.test.ts
git commit -m "feat: add image crop geometry helpers"
```

## Task 2: Crop Processing Hook

**Files:**
- Modify: `src/hooks/useImageResizer.ts`

- [ ] **Step 1: Update hook to accept explicit crop rectangles**

Modify `src/hooks/useImageResizer.ts` so it imports `CropRect`, removes centered crop calculation from `processOneFile`, and adds `processCropFile`:

```ts
import type { CropRect } from '@/utils/imageCropGeometry'
```

Add this function inside `useImageResizer`:

```ts
  async function processCropFile(file: File, cropRect: CropRect): Promise<Blob> {
    return cropImage(file, {
      x: Math.max(0, Math.round(cropRect.x)),
      y: Math.max(0, Math.round(cropRect.y)),
      width: Math.max(1, Math.round(cropRect.width)),
      height: Math.max(1, Math.round(cropRect.height)),
    })
  }
```

Change the crop branch in `processOneFile` to:

```ts
      if (toolMode.value === 'crop') {
        return processCropFile(file, {
          x: 0,
          y: 0,
          width: bitmap.width,
          height: bitmap.height,
        })
      }
```

Return `processCropFile` from the hook.

- [ ] **Step 2: Run typecheck/build**

Run: `pnpm run build`

Expected: PASS.

- [ ] **Step 3: Commit**

```bash
git add src/hooks/useImageResizer.ts
git commit -m "feat: support explicit image crop rectangles"
```

## Task 3: Crop Editor Component

**Files:**
- Create: `src/views/image/components/CropEditor.vue`

- [ ] **Step 1: Create the crop editor component**

Create `src/views/image/components/CropEditor.vue` with these behaviors:

```vue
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
  const [w, h] = ratioPreset.value.split(':').map(Number)
  return w / h
})

const displayScale = computed(() => {
  if (!imageNaturalWidth.value || !imageDisplayWidth.value) return 1
  return imageDisplayWidth.value / imageNaturalWidth.value
})

const displayCropRect = computed(() => scaleRect(cropRect.value, displayScale.value))

function revokeImageUrl(): void {
  if (imageUrl.value) URL.revokeObjectURL(imageUrl.value)
  imageUrl.value = ''
}

function emitCrop(): void {
  emit('cropChange', cropRect.value)
  emit('targetChange', {
    width: cropRect.value.width,
    height: cropRect.value.height,
  })
}

function resetToCenteredSelection(): void {
  if (!imageNaturalWidth.value || !imageNaturalHeight.value) return
  cropRect.value = centerCropRect(
    imageNaturalWidth.value,
    imageNaturalHeight.value,
    props.targetWidth,
    props.targetHeight,
  )
  emitCrop()
  drawPreview()
}

function maximizeSelection(): void {
  if (!imageNaturalWidth.value || !imageNaturalHeight.value) return
  cropRect.value = createMaxCropRect(
    imageNaturalWidth.value,
    imageNaturalHeight.value,
    activeRatio.value,
  )
  emitCrop()
  drawPreview()
}

function centerSelection(): void {
  if (!imageNaturalWidth.value || !imageNaturalHeight.value) return
  cropRect.value = centerCropRect(
    imageNaturalWidth.value,
    imageNaturalHeight.value,
    cropRect.value.width,
    cropRect.value.height,
  )
  emitCrop()
  drawPreview()
}

function updateDisplaySize(): void {
  const img = sourceImageRef.value
  if (!img) return
  const rect = img.getBoundingClientRect()
  imageDisplayWidth.value = rect.width
  imageDisplayHeight.value = rect.height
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
    cropRect.value = moveCropRect(
      state.startRect,
      deltaX,
      deltaY,
      imageNaturalWidth.value,
      imageNaturalHeight.value,
    )
  } else if (state.handle) {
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
    cropRect.value = resizeCropRect(
      state.startRect,
      state.handle,
      nextWidth,
      nextHeight,
      imageNaturalWidth.value,
      imageNaturalHeight.value,
      activeRatio.value,
    )
  }
  emitCrop()
  drawPreview()
}

function handlePointerUp(): void {
  dragState.value = null
}

function drawPreview(): void {
  nextTick(() => {
    const canvas = previewCanvasRef.value
    const img = sourceImageRef.value
    if (!canvas || !img || !imageNaturalWidth.value) return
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

watch(
  () => props.file,
  (file) => {
    revokeImageUrl()
    imageUrl.value = URL.createObjectURL(file)
  },
  { immediate: true },
)

watch(
  () => [props.targetWidth, props.targetHeight],
  ([width, height]) => {
    if (!imageNaturalWidth.value || !imageNaturalHeight.value) return
    cropRect.value = clampCropRect(
      centerCropRect(imageNaturalWidth.value, imageNaturalHeight.value, width, height),
      imageNaturalWidth.value,
      imageNaturalHeight.value,
    )
    drawPreview()
    emitCrop()
  },
)

onBeforeUnmount(() => {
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
        <button type="button" class="crop-editor__action" :disabled="disabled" @click="centerSelection">居中</button>
        <button type="button" class="crop-editor__action" :disabled="disabled" @click="maximizeSelection">最大化</button>
        <button type="button" class="crop-editor__action" :disabled="disabled" @click="resetToCenteredSelection">重置选区</button>
      </div>
    </div>

    <div class="crop-editor__workspace">
      <div class="crop-editor__stage">
        <div
          class="crop-editor__image-wrap"
          :style="{ width: `${imageDisplayWidth}px`, height: `${imageDisplayHeight}px` }"
          @pointermove="handlePointerMove"
          @pointerup="handlePointerUp"
          @pointercancel="handlePointerUp"
        >
          <img
            ref="sourceImageRef"
            class="crop-editor__image"
            :src="imageUrl"
            alt=""
            @load="handleImageLoad"
          />
          <div
            class="crop-editor__box"
            :style="{
              left: `${displayCropRect.x}px`,
              top: `${displayCropRect.y}px`,
              width: `${displayCropRect.width}px`,
              height: `${displayCropRect.height}px`,
            }"
            @pointerdown="startMove"
          >
            <span class="crop-editor__grid crop-editor__grid--v crop-editor__grid--one" />
            <span class="crop-editor__grid crop-editor__grid--v crop-editor__grid--two" />
            <span class="crop-editor__grid crop-editor__grid--h crop-editor__grid--one" />
            <span class="crop-editor__grid crop-editor__grid--h crop-editor__grid--two" />
            <button
              v-for="handle in ['nw', 'n', 'ne', 'e', 'se', 's', 'sw', 'w']"
              :key="handle"
              type="button"
              class="crop-editor__handle"
              :class="`crop-editor__handle--${handle}`"
              :aria-label="`调整 ${handle}`"
              @pointerdown="startResize(handle as CropHandle, $event)"
            />
          </div>
        </div>
      </div>

      <aside class="crop-editor__preview">
        <span class="crop-editor__label">效果预览</span>
        <canvas ref="previewCanvasRef" class="crop-editor__canvas" />
        <dl class="crop-editor__meta">
          <div>
            <dt>原图</dt>
            <dd>{{ imageNaturalWidth }}×{{ imageNaturalHeight }}</dd>
          </div>
          <div>
            <dt>选区</dt>
            <dd>{{ cropRect.width }}×{{ cropRect.height }}</dd>
          </div>
          <div>
            <dt>坐标</dt>
            <dd>{{ cropRect.x }}, {{ cropRect.y }}</dd>
          </div>
        </dl>
      </aside>
    </div>
  </section>
</template>
```

- [ ] **Step 2: Add component styles**

Add scoped styles in the same file:

```css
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
  border: 1px solid var(--color-border);
  border-radius: var(--radius-sm);
  background: var(--color-card-bg);
  color: var(--color-text);
  cursor: pointer;
  font-size: 0.8125rem;
  padding: 0.4rem 0.7rem;
}

.crop-editor__ratio--active {
  border-color: var(--color-primary);
  color: var(--color-primary);
}

.crop-editor__workspace {
  display: grid;
  grid-template-columns: minmax(0, 1fr) minmax(16rem, 22rem);
  gap: 1rem;
}

.crop-editor__stage {
  min-height: 22rem;
  overflow: auto;
  border: 1px solid var(--color-border);
  border-radius: var(--radius-md);
  background: var(--color-bg);
  padding: 1rem;
}

.crop-editor__image-wrap {
  position: relative;
  max-width: 100%;
  margin: 0 auto;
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

.crop-editor__grid--one {
  left: 33.333%;
  top: 33.333%;
}

.crop-editor__grid--two {
  left: 66.666%;
  top: 66.666%;
}

.crop-editor__handle {
  position: absolute;
  width: 0.85rem;
  height: 0.85rem;
  border: 2px solid #fff;
  border-radius: 999px;
  background: var(--color-primary);
  padding: 0;
  touch-action: none;
}

.crop-editor__handle--nw { left: -0.425rem; top: -0.425rem; cursor: nwse-resize; }
.crop-editor__handle--n { left: calc(50% - 0.425rem); top: -0.425rem; cursor: ns-resize; }
.crop-editor__handle--ne { right: -0.425rem; top: -0.425rem; cursor: nesw-resize; }
.crop-editor__handle--e { right: -0.425rem; top: calc(50% - 0.425rem); cursor: ew-resize; }
.crop-editor__handle--se { right: -0.425rem; bottom: -0.425rem; cursor: nwse-resize; }
.crop-editor__handle--s { left: calc(50% - 0.425rem); bottom: -0.425rem; cursor: ns-resize; }
.crop-editor__handle--sw { left: -0.425rem; bottom: -0.425rem; cursor: nesw-resize; }
.crop-editor__handle--w { left: -0.425rem; top: calc(50% - 0.425rem); cursor: ew-resize; }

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
```

- [ ] **Step 3: Run build**

Run: `pnpm run build`

Expected: PASS.

- [ ] **Step 4: Commit**

```bash
git add src/views/image/components/CropEditor.vue
git commit -m "feat: add interactive crop editor"
```

## Task 4: Wire Crop Editor Into Image Resizer

**Files:**
- Modify: `src/views/image/ImageResizer.vue`

- [ ] **Step 1: Import crop editor and crop type**

Add imports:

```ts
import CropEditor from './components/CropEditor.vue'
import type { CropRect } from '@/utils/imageCropGeometry'
```

- [ ] **Step 2: Add crop state and first-file computed values**

Add near existing refs:

```ts
const activeCropRect = ref<CropRect | null>(null)
const cropFiles = computed(() => selectedFiles.value.slice(0, 1))
const firstFile = computed(() => selectedFiles.value[0] ?? null)
const isCropMode = computed(() => toolMode.value === 'crop')
const hasMultipleFilesInCropMode = computed(() => isCropMode.value && selectedFiles.value.length > 1)
```

Add handlers:

```ts
function handleCropChange(rect: CropRect) {
  activeCropRect.value = rect
}

function handleCropTargetChange(size: { width: number; height: number }) {
  targetWidth.value = size.width
  targetHeight.value = size.height
}
```

- [ ] **Step 3: Update apply behavior**

Replace `handleApply` with:

```ts
async function handleApply() {
  if (toolMode.value === 'crop') {
    if (!firstFile.value || !activeCropRect.value) return
    await processFiles(cropFiles.value, (file) => processCropFile(file, activeCropRect.value as CropRect))
    return
  }
  await processFiles(selectedFiles.value, processOneFile)
}
```

Include `processCropFile` in the destructuring from `useImageResizer()`.

- [ ] **Step 4: Reset crop state with selected files**

Update `handleFilesSelected` and `handleReset`:

```ts
function handleFilesSelected(files: File[]) {
  selectedFiles.value = files
  activeCropRect.value = null
  reset()
}

function handleReset() {
  selectedFiles.value = []
  activeCropRect.value = null
  reset()
}
```

- [ ] **Step 5: Add crop UI to the template**

Insert after the crop width/height row and before preset sizes:

```vue
          <p v-if="hasMultipleFilesInCropMode" class="resizer__notice">
            {{ '裁剪模式仅处理首张图片，缩放模式仍支持批量处理。' }}
          </p>

          <CropEditor
            v-if="toolMode === 'crop' && firstFile"
            :file="firstFile"
            :target-width="targetWidth"
            :target-height="targetHeight"
            :disabled="isProcessing"
            @crop-change="handleCropChange"
            @target-change="handleCropTargetChange"
          />
```

Change the result list to:

```vue
        <ImageToolResultList :files="isCropMode ? cropFiles : selectedFiles" :results="results" @download="handleDownloadSingle" />
```

- [ ] **Step 6: Add notice style**

Add to the existing scoped style:

```css
.resizer__notice {
  margin: 0;
  border: 1px solid var(--color-warning);
  border-radius: var(--radius-sm);
  background: color-mix(in srgb, var(--color-warning) 12%, transparent);
  color: var(--color-text);
  font-size: 0.875rem;
  padding: 0.65rem 0.75rem;
}
```

- [ ] **Step 7: Run build**

Run: `pnpm run build`

Expected: PASS.

- [ ] **Step 8: Commit**

```bash
git add src/views/image/ImageResizer.vue
git commit -m "feat: wire crop editor into image resizer"
```

## Task 5: Verification And Polish

**Files:**
- Modify only files touched in earlier tasks if verification finds issues.

- [ ] **Step 1: Run full test suite**

Run: `pnpm test:run`

Expected: PASS.

- [ ] **Step 2: Run production build**

Run: `pnpm run build`

Expected: PASS.

- [ ] **Step 3: Manual browser check**

Run the dev server:

```bash
pnpm exec vite --host 127.0.0.1 --port 5180
```

Open `/image/resizer` and verify:

- Uploading multiple files in crop mode shows the first-file notice.
- The crop box is visible on the image.
- Dragging the box updates the preview and metadata.
- Dragging handles resizes the box within image bounds.
- Ratio buttons lock the crop box ratio.
- Applying crop produces one result.
- Switching to resize mode processes all selected files.

- [ ] **Step 4: Commit any fixes**

If verification required changes:

```bash
git add src/utils/imageCropGeometry.ts src/utils/imageCropGeometry.test.ts src/views/image/components/CropEditor.vue src/hooks/useImageResizer.ts src/views/image/ImageResizer.vue
git commit -m "fix: polish image crop editor"
```

If no changes were needed, do not create an empty commit.
