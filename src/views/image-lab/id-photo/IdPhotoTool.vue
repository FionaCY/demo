<script setup lang="ts">
import { computed, onBeforeUnmount, ref } from 'vue'
import { ToolLayout } from '@/components/tool-layout'
import {
  ID_PHOTO_BACKGROUND_OPTIONS,
  ID_PHOTO_SPECS,
} from '@/utils/image-lab/idPhotoConfig'
import {
  createIdPhotoOutputName,
  processIdPhoto,
  type ProcessIdPhotoResult,
} from '@/utils/image-lab/idPhotoProcessor'
import { createImageThumbnail } from '@/utils/image-lab/thumbnail'
import { loadImageLabVisionModels } from '@/utils/image-lab/ai/visionModelLoader'
import { selectBestRendererBackend, type RendererSelection } from '@/utils/image-lab/renderers/rendererFactory'
import type {
  IdPhotoBackgroundId,
  IdPhotoSpecId,
  ProcessingMetric,
  ThumbnailResult,
} from '@/types/imageLab'

const fileInput = ref<HTMLInputElement | null>(null)
const sourceFile = ref<File | null>(null)
const thumbnail = ref<ThumbnailResult | null>(null)
const previewUrl = ref<string | null>(null)
const selectedSpec = ref<IdPhotoSpecId>('one-inch')
const selectedBackground = ref<IdPhotoBackgroundId>('white')
const isProcessing = ref(false)
const errorMessage = ref('')
const modelStatus = ref<'idle' | 'loading' | 'ready' | 'fallback'>('idle')
const rendererBackend = ref<RendererSelection>('unavailable')
const lastResult = ref<ProcessIdPhotoResult | null>(null)
const metrics = ref<ProcessingMetric[]>([])

const hasImage = computed(() => sourceFile.value !== null)
const canDownload = computed(() => previewUrl.value !== null && !isProcessing.value)

function revokeObjectUrl(url: string | null): void {
  if (url) {
    URL.revokeObjectURL(url)
  }
}

function clearPreview(): void {
  revokeObjectUrl(previewUrl.value)
  previewUrl.value = null
}

function clearThumbnail(): void {
  if (thumbnail.value) {
    revokeObjectUrl(thumbnail.value.url)
    thumbnail.value = null
  }
}

function recordMetric(label: string, startedAt: number): void {
  metrics.value.push({
    label,
    value: `${Math.round(performance.now() - startedAt)} ms`,
  })
}

async function refreshRendererBackend(): Promise<void> {
  rendererBackend.value = await selectBestRendererBackend()
}

async function warmupModels(): Promise<void> {
  modelStatus.value = 'loading'
  try {
    await loadImageLabVisionModels()
    modelStatus.value = 'ready'
  } catch {
    // 模型文件没有放入 public/models 时会进入这里；页面仍保留 Canvas fallback。
    modelStatus.value = 'fallback'
  }
}

async function renderPreview(): Promise<void> {
  if (!sourceFile.value) {
    return
  }

  isProcessing.value = true
  errorMessage.value = ''
  metrics.value = []
  const totalStartedAt = performance.now()

  try {
    const processStartedAt = performance.now()
    const result = await processIdPhoto(sourceFile.value, {
      specId: selectedSpec.value,
      backgroundId: selectedBackground.value,
      quality: 0.92,
    })
    recordMetric('证件照合成', processStartedAt)
    clearPreview()
    previewUrl.value = URL.createObjectURL(result.blob)
    lastResult.value = result
    recordMetric('总耗时', totalStartedAt)
  } catch (error) {
    errorMessage.value = error instanceof Error ? error.message : '图片处理失败'
  } finally {
    isProcessing.value = false
  }
}

async function handleFileChange(event: Event): Promise<void> {
  const input = event.target as HTMLInputElement
  const file = input.files?.[0]
  if (!file) {
    return
  }

  clearPreview()
  clearThumbnail()
  sourceFile.value = file
  errorMessage.value = ''
  metrics.value = []

  try {
    const thumbnailStartedAt = performance.now()
    thumbnail.value = await createImageThumbnail(file)
    recordMetric('缩略图生成', thumbnailStartedAt)
    await renderPreview()
  } catch (error) {
    errorMessage.value = error instanceof Error ? error.message : '图片读取失败'
  }
}

function handlePickFile(): void {
  fileInput.value?.click()
}

async function handleOptionChange(): Promise<void> {
  await renderPreview()
}

function handleDownload(): void {
  if (!previewUrl.value || !sourceFile.value) {
    return
  }
  const link = document.createElement('a')
  link.href = previewUrl.value
  link.download = createIdPhotoOutputName(
    sourceFile.value.name,
    selectedSpec.value,
    selectedBackground.value,
  )
  link.click()
}

function handleReset(): void {
  clearPreview()
  clearThumbnail()
  sourceFile.value = null
  lastResult.value = null
  metrics.value = []
  errorMessage.value = ''
  if (fileInput.value) {
    fileInput.value.value = ''
  }
}

void refreshRendererBackend()
void warmupModels()

onBeforeUnmount(() => {
  clearPreview()
  clearThumbnail()
})
</script>

<template>
  <ToolLayout title="AI 证件照">
    <div class="id-photo-tool">
      <input
        ref="fileInput"
        class="id-photo-tool__file"
        type="file"
        accept="image/*"
        @change="handleFileChange"
      >

      <section class="id-photo-tool__sidebar">
        <button type="button" class="id-photo-tool__upload" @click="handlePickFile">
          {{ hasImage ? '更换图片' : '上传图片' }}
        </button>

        <div v-if="thumbnail" class="source-panel">
          <img :src="thumbnail.url" :width="thumbnail.width" :height="thumbnail.height" alt="原图缩略图">
          <p>{{ sourceFile?.name }}</p>
        </div>

        <div class="status-panel">
          <p><strong>模型状态</strong>{{ modelStatus === 'ready' ? 'WASM 模型已就绪' : modelStatus === 'loading' ? '加载 MediaPipe 模型中' : modelStatus === 'fallback' ? '使用 Canvas 降级' : '准备中' }}</p>
          <p><strong>渲染后端</strong>{{ rendererBackend }}</p>
          <p v-if="lastResult"><strong>合成模式</strong>{{ lastResult.mode }}</p>
        </div>
      </section>

      <section class="id-photo-tool__preview">
        <div v-if="previewUrl" class="preview-stage">
          <img :src="previewUrl" alt="证件照预览">
        </div>
        <div v-else class="preview-empty">
          上传一张正面人像后预览证件照效果
        </div>
        <p v-if="isProcessing" class="id-photo-tool__hint">处理中...</p>
        <p v-if="errorMessage" class="id-photo-tool__error">{{ errorMessage }}</p>
      </section>

      <aside class="id-photo-tool__controls">
        <div class="control-group">
          <h2>规格</h2>
          <button
            v-for="spec in ID_PHOTO_SPECS"
            :key="spec.id"
            type="button"
            class="option-button"
            :class="{ 'option-button--active': selectedSpec === spec.id }"
            @click="selectedSpec = spec.id; handleOptionChange()"
          >
            <span>{{ spec.label }}</span>
            <small>{{ spec.width }} x {{ spec.height }}</small>
          </button>
        </div>

        <div class="control-group">
          <h2>背景</h2>
          <button
            v-for="background in ID_PHOTO_BACKGROUND_OPTIONS"
            :key="background.id"
            type="button"
            class="swatch-button"
            :class="{ 'swatch-button--active': selectedBackground === background.id }"
            @click="selectedBackground = background.id; handleOptionChange()"
          >
            <span
              class="swatch-button__color"
              :style="{ background: background.color ?? 'linear-gradient(135deg, #f8fafc, #cbd5e1)' }"
            />
            {{ background.label }}
          </button>
        </div>

        <div class="control-group">
          <h2>导出</h2>
          <button type="button" class="primary-action" :disabled="!canDownload" @click="handleDownload">
            下载证件照
          </button>
          <button type="button" class="secondary-action" @click="handleReset">
            重置
          </button>
        </div>

        <div class="control-group">
          <h2>处理耗时</h2>
          <p v-if="metrics.length === 0" class="empty-metric">等待处理</p>
          <dl v-else class="metric-list">
            <template v-for="metric in metrics" :key="metric.label">
              <dt>{{ metric.label }}</dt>
              <dd>{{ metric.value }}</dd>
            </template>
          </dl>
        </div>

        <details class="tech-notes">
          <summary>技术说明</summary>
          <p>第一阶段优先加载 MediaPipe Tasks Vision，模型运行在浏览器 WASM/Worker 方向上；模型资产未就绪时使用 Canvas 边缘 flood fill 降级换底。</p>
          <p>WebGPU 当前只做能力检测和 renderer adapter，后续滤镜、美颜、大图实时预览再启用 shader 管线。</p>
        </details>
      </aside>
    </div>
  </ToolLayout>
</template>

<style scoped>
.id-photo-tool {
  display: grid;
  grid-template-columns: minmax(180px, 240px) minmax(260px, 1fr) minmax(240px, 300px);
  gap: 1rem;
}

.id-photo-tool__file {
  display: none;
}

.id-photo-tool__sidebar,
.id-photo-tool__controls {
  display: flex;
  flex-direction: column;
  gap: 1rem;
}

.id-photo-tool__upload,
.primary-action,
.secondary-action,
.option-button,
.swatch-button {
  min-height: 2.5rem;
  border: 1px solid var(--color-border);
  border-radius: var(--radius-md);
  background: #fff;
  color: var(--color-text);
  cursor: pointer;
}

.id-photo-tool__upload,
.primary-action {
  border-color: var(--color-primary);
  background: var(--color-primary);
  color: #fff;
  font-weight: 700;
}

.primary-action:disabled {
  cursor: not-allowed;
  opacity: 0.5;
}

.source-panel,
.status-panel,
.control-group,
.tech-notes {
  border: 1px solid var(--color-border);
  border-radius: var(--radius-md);
  padding: 1rem;
  background: #fff;
}

.source-panel img {
  width: 100%;
  height: auto;
  border-radius: var(--radius-sm);
}

.source-panel p,
.status-panel p,
.tech-notes p {
  margin: 0.5rem 0 0;
  color: var(--color-text-secondary);
  font-size: 0.8125rem;
  line-height: 1.5;
  overflow-wrap: anywhere;
}

.status-panel strong {
  display: block;
  color: var(--color-text);
}

.id-photo-tool__preview {
  min-height: 560px;
}

.preview-stage,
.preview-empty {
  min-height: 520px;
  display: flex;
  align-items: center;
  justify-content: center;
  border: 1px solid var(--color-border);
  border-radius: var(--radius-md);
  background: repeating-conic-gradient(#f1f5f9 0 25%, #fff 0 50%) 50% / 24px 24px;
}

.preview-stage img {
  max-width: min(100%, 380px);
  max-height: 500px;
  box-shadow: var(--shadow-card);
}

.preview-empty {
  color: var(--color-text-secondary);
  text-align: center;
}

.control-group h2 {
  margin: 0 0 0.75rem;
  font-size: 1rem;
}

.option-button,
.swatch-button {
  width: 100%;
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin-top: 0.5rem;
  padding: 0.625rem 0.75rem;
}

.option-button--active,
.swatch-button--active {
  border-color: var(--color-primary);
  box-shadow: 0 0 0 2px color-mix(in srgb, var(--color-primary) 18%, transparent);
}

.swatch-button {
  justify-content: flex-start;
  gap: 0.625rem;
}

.swatch-button__color {
  width: 1.25rem;
  height: 1.25rem;
  border: 1px solid var(--color-border);
  border-radius: 50%;
}

.secondary-action {
  width: 100%;
  margin-top: 0.5rem;
}

.primary-action {
  width: 100%;
}

.metric-list {
  display: grid;
  grid-template-columns: 1fr auto;
  gap: 0.375rem 0.75rem;
  margin: 0;
  font-size: 0.8125rem;
}

.metric-list dt {
  color: var(--color-text-secondary);
}

.metric-list dd {
  margin: 0;
  font-weight: 700;
}

.empty-metric,
.id-photo-tool__hint,
.id-photo-tool__error {
  color: var(--color-text-secondary);
  font-size: 0.875rem;
}

.id-photo-tool__error {
  color: var(--color-danger);
}

@media (max-width: 900px) {
  .id-photo-tool {
    grid-template-columns: 1fr;
  }

  .id-photo-tool__preview {
    min-height: auto;
  }

  .preview-stage,
  .preview-empty {
    min-height: 360px;
  }
}
</style>
