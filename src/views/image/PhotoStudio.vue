<script setup lang="ts">
import { computed, onBeforeUnmount, reactive, ref, watch } from 'vue'
import { ToolLayout } from '@/components/tool-layout'
import { FileUploader } from '@/components/file-uploader'
import { ProgressBar } from '@/components/progress-bar'
import { useBatchProcessing } from '@/hooks/useBatchProcessing'
import { useFileDownload } from '@/hooks/useFileDownload'
import {
  DEFAULT_PHOTO_STUDIO_OPTIONS,
  createImageThumbnail,
  getPhotoOutputName,
  processPhoto,
  type CropPreset,
  type IdPhotoBackground,
  type PhotoFilterPreset,
  type PhotoStudioOptions,
  type PortraitEffect,
} from '@/utils/photoStudio'
import type { FileProcessingResult } from '@/types/toolkit'

interface AlbumItem {
  id: string
  file: File
  thumbUrl: string
  thumbWidth: number
  thumbHeight: number
}

const { downloadBlob, downloadAsZip } = useFileDownload()

const filterPresets: Array<{ value: PhotoFilterPreset; label: string }> = [
  { value: 'clean', label: '清透' },
  { value: 'vivid', label: '鲜明' },
  { value: 'film', label: '胶片' },
  { value: 'mono', label: '黑白' },
]

const backgroundOptions: Array<{
  value: IdPhotoBackground
  label: string
  color: string
}> = [
  { value: 'original', label: '原图', color: 'linear-gradient(135deg, #f8fafc, #cbd5e1)' },
  { value: 'white', label: '白底', color: '#ffffff' },
  { value: 'red', label: '红底', color: '#dc2424' },
  { value: 'blue', label: '蓝底', color: '#246cdc' },
]

const cropPresets: Array<{ value: CropPreset; label: string }> = [
  { value: 'original', label: '原始比例' },
  { value: 'square', label: '1:1 方图' },
  { value: 'portrait34', label: '3:4 竖图' },
  { value: 'landscape43', label: '4:3 横图' },
  { value: 'story916', label: '9:16 海报' },
  { value: 'idOneInch', label: '一寸照' },
  { value: 'idTwoInch', label: '二寸照' },
]

const portraitEffects: Array<{ value: PortraitEffect; label: string }> = [
  { value: 'none', label: '无' },
  { value: 'softFocus', label: '柔焦' },
  { value: 'backgroundBlur', label: '背景虚化' },
  { value: 'backgroundDim', label: '背景压暗' },
]

const albumItems = ref<AlbumItem[]>([])
const activeId = ref<string | null>(null)
const previewUrl = ref<string | null>(null)
const isLoadingAlbum = ref(false)
const isPreviewing = ref(false)
const previewError = ref('')
let previewTimer: ReturnType<typeof setTimeout> | undefined
let previewRequestId = 0

const options = reactive<PhotoStudioOptions>({ ...DEFAULT_PHOTO_STUDIO_OPTIONS })

const {
  results,
  currentIndex,
  totalCount,
  status,
  isProcessing,
  processFiles,
  reset,
} = useBatchProcessing<Blob>()

const hasAlbum = computed(() => albumItems.value.length > 0)
const activeItem = computed(() =>
  albumItems.value.find((item) => item.id === activeId.value) ?? null,
)

function revokePreviewUrl(): void {
  if (previewUrl.value) {
    URL.revokeObjectURL(previewUrl.value)
    previewUrl.value = null
  }
}

function revokeAlbumUrls(): void {
  for (const item of albumItems.value) {
    URL.revokeObjectURL(item.thumbUrl)
  }
}

function buildOptionsForPreview(): PhotoStudioOptions {
  return {
    ...options,
    maxEdge: 1200,
    outputQuality: 88,
  }
}

async function refreshPreview(): Promise<void> {
  const item = activeItem.value
  if (!item) {
    revokePreviewUrl()
    return
  }
  const requestId = previewRequestId + 1
  previewRequestId = requestId
  isPreviewing.value = true
  previewError.value = ''
  try {
    const blob = await processPhoto(item.file, buildOptionsForPreview())
    if (requestId !== previewRequestId) {
      return
    }
    revokePreviewUrl()
    previewUrl.value = URL.createObjectURL(blob)
  } catch (error) {
    if (requestId === previewRequestId) {
      previewError.value = error instanceof Error ? error.message : '出错了'
      revokePreviewUrl()
    }
  } finally {
    if (requestId === previewRequestId) {
      isPreviewing.value = false
    }
  }
}

function schedulePreview(): void {
  if (!hasAlbum.value) {
    return
  }
  if (previewTimer !== undefined) {
    clearTimeout(previewTimer)
  }
  previewTimer = setTimeout(() => {
    void refreshPreview()
  }, 180)
}

async function handleFilesSelected(files: File[]): Promise<void> {
  isLoadingAlbum.value = true
  reset()
  revokePreviewUrl()
  revokeAlbumUrls()
  albumItems.value = []
  activeId.value = null
  previewError.value = ''
  const nextItems: AlbumItem[] = []
  try {
    for (const file of files) {
      const thumb = await createImageThumbnail(file)
      nextItems.push({
        id: crypto.randomUUID(),
        file,
        thumbUrl: thumb.url,
        thumbWidth: thumb.width,
        thumbHeight: thumb.height,
      })
    }
    albumItems.value = nextItems
    activeId.value = nextItems[0]?.id ?? null
    await refreshPreview()
  } finally {
    isLoadingAlbum.value = false
  }
}

function handleSelectItem(id: string): void {
  activeId.value = id
}

function handleResetOptions(): void {
  Object.assign(options, DEFAULT_PHOTO_STUDIO_OPTIONS)
}

async function handleDownloadActive(): Promise<void> {
  const item = activeItem.value
  if (!item || isProcessing.value) {
    return
  }
  const blob = await processPhoto(item.file, { ...options })
  downloadBlob(blob, getPhotoOutputName(item.file.name, 'studio'))
}

function isDoneWithBlob(
  item: FileProcessingResult<Blob>,
): item is FileProcessingResult<Blob> & { result: Blob } {
  return item.status === 'done' && item.result !== undefined
}

async function handleDownloadBatch(): Promise<void> {
  if (albumItems.value.length === 0 || isProcessing.value) {
    return
  }
  const currentOptions = { ...options }
  await processFiles(albumItems.value.map((item) => item.file), async (file) => {
    return processPhoto(file, currentOptions)
  })
  const items = results.value.filter(isDoneWithBlob).map((row) => ({
    fileName: getPhotoOutputName(row.fileName, 'studio'),
    blob: row.result,
  }))
  if (items.length > 0) {
    await downloadAsZip(items, 'photo-studio-export.zip')
  }
}

function handleClearAlbum(): void {
  reset()
  revokePreviewUrl()
  revokeAlbumUrls()
  albumItems.value = []
  activeId.value = null
  previewError.value = ''
}

watch([activeId, options], () => {
  schedulePreview()
}, { deep: true })

onBeforeUnmount(() => {
  if (previewTimer !== undefined) {
    clearTimeout(previewTimer)
  }
  revokePreviewUrl()
  revokeAlbumUrls()
})
</script>

<template>
  <ToolLayout :title="'AI 美颜相册'">
    <div class="photo-studio">
      <FileUploader
        v-if="!hasAlbum"
        accept="image/*,.heic,.heif"
        :max-files="80"
        @files-selected="handleFilesSelected"
      />

      <div v-if="isLoadingAlbum" class="photo-studio__loading">
        {{ '加载中...' }}
      </div>

      <div v-if="hasAlbum" class="photo-studio__workspace">
        <aside class="photo-studio__library">
          <div class="photo-studio__library-header">
            <strong>{{ '相册' }}</strong>
            <button type="button" class="photo-studio__link-btn" @click="handleClearAlbum">
              {{ '重置' }}
            </button>
          </div>
          <div class="photo-studio__thumb-grid">
            <button
              v-for="item in albumItems"
              :key="item.id"
              type="button"
              class="photo-studio__thumb"
              :class="{ 'photo-studio__thumb--active': item.id === activeId }"
              @click="handleSelectItem(item.id)"
            >
              <img :src="item.thumbUrl" :alt="item.file.name" />
              <span>{{ item.file.name }}</span>
            </button>
          </div>
        </aside>

        <section class="photo-studio__preview-panel">
          <div class="photo-studio__preview">
            <img v-if="previewUrl" :src="previewUrl" :alt="activeItem?.file.name ?? ''" />
            <div v-else class="photo-studio__preview-empty">
              {{ isPreviewing ? '处理中...' : '暂无数据' }}
            </div>
            <div v-if="isPreviewing" class="photo-studio__preview-badge">
              {{ '处理中...' }}
            </div>
          </div>
          <p v-if="previewError" class="photo-studio__error">{{ previewError }}</p>

          <ProgressBar
            :current="currentIndex + 1"
            :total="totalCount"
            :status="status"
          />

          <div class="photo-studio__actions">
            <button
              type="button"
              class="photo-studio__btn photo-studio__btn--primary"
              :disabled="isProcessing || !activeItem"
              @click="handleDownloadActive"
            >
              {{ '下载当前' }}
            </button>
            <button
              type="button"
              class="photo-studio__btn"
              :disabled="isProcessing"
              @click="handleDownloadBatch"
            >
              {{ '批量打包' }}
            </button>
          </div>
        </section>

        <aside class="photo-studio__controls">
          <section class="photo-studio__control-group">
            <h2>{{ '构图规格' }}</h2>
            <div class="photo-studio__preset-grid">
              <button
                v-for="preset in cropPresets"
                :key="preset.value"
                type="button"
                :class="{ 'photo-studio__preset-active': options.cropPreset === preset.value }"
                @click="options.cropPreset = preset.value"
              >
                {{ preset.label }}
              </button>
            </div>
          </section>

          <section class="photo-studio__control-group">
            <h2>{{ '滤镜' }}</h2>
            <div class="photo-studio__segmented">
              <button
                v-for="preset in filterPresets"
                :key="preset.value"
                type="button"
                :class="{ 'photo-studio__segmented-active': options.filterPreset === preset.value }"
                @click="options.filterPreset = preset.value"
              >
                {{ preset.label }}
              </button>
            </div>
            <label class="photo-studio__field">
              <span>{{ '滤镜强度' }} {{ options.filterIntensity }}%</span>
              <input v-model.number="options.filterIntensity" type="range" min="0" max="100" />
            </label>
          </section>

          <section class="photo-studio__control-group">
            <h2>{{ '美颜' }}</h2>
            <label class="photo-studio__field">
              <span>{{ '智能磨皮' }} {{ options.skinSmooth }}%</span>
              <input v-model.number="options.skinSmooth" type="range" min="0" max="100" />
            </label>
            <label class="photo-studio__field">
              <span>{{ '肤色提亮' }} {{ options.skinBright }}%</span>
              <input v-model.number="options.skinBright" type="range" min="0" max="60" />
            </label>
          </section>

          <section class="photo-studio__control-group">
            <h2>{{ '调色' }}</h2>
            <label class="photo-studio__field">
              <span>{{ '曝光' }} {{ options.exposure }}</span>
              <input v-model.number="options.exposure" type="range" min="-40" max="40" />
            </label>
            <label class="photo-studio__field">
              <span>{{ '对比' }} {{ options.contrast }}</span>
              <input v-model.number="options.contrast" type="range" min="-50" max="50" />
            </label>
            <label class="photo-studio__field">
              <span>{{ '饱和' }} {{ options.saturation }}</span>
              <input v-model.number="options.saturation" type="range" min="-50" max="70" />
            </label>
            <label class="photo-studio__field">
              <span>{{ '色温' }} {{ options.warmth }}</span>
              <input v-model.number="options.warmth" type="range" min="-40" max="40" />
            </label>
            <label class="photo-studio__field">
              <span>{{ '高光' }} {{ options.highlights }}</span>
              <input v-model.number="options.highlights" type="range" min="-40" max="60" />
            </label>
            <label class="photo-studio__field">
              <span>{{ '阴影' }} {{ options.shadows }}</span>
              <input v-model.number="options.shadows" type="range" min="-40" max="60" />
            </label>
          </section>

          <section class="photo-studio__control-group">
            <h2>{{ '证件照底色' }}</h2>
            <div class="photo-studio__swatches">
              <button
                v-for="bg in backgroundOptions"
                :key="bg.value"
                type="button"
                class="photo-studio__swatch"
                :class="{ 'photo-studio__swatch--active': options.background === bg.value }"
                @click="options.background = bg.value"
              >
                <span :style="{ background: bg.color }" />
                {{ bg.label }}
              </button>
            </div>
          </section>

          <section class="photo-studio__control-group">
            <h2>{{ '人像氛围' }}</h2>
            <div class="photo-studio__preset-grid">
              <button
                v-for="effect in portraitEffects"
                :key="effect.value"
                type="button"
                :class="{ 'photo-studio__preset-active': options.portraitEffect === effect.value }"
                @click="options.portraitEffect = effect.value"
              >
                {{ effect.label }}
              </button>
            </div>
          </section>

          <section class="photo-studio__control-group">
            <h2>{{ '质感细节' }}</h2>
            <label class="photo-studio__field">
              <span>{{ '清晰度' }} {{ options.sharpen }}%</span>
              <input v-model.number="options.sharpen" type="range" min="0" max="100" />
            </label>
            <label class="photo-studio__field">
              <span>{{ '胶片颗粒' }} {{ options.grain }}%</span>
              <input v-model.number="options.grain" type="range" min="0" max="100" />
            </label>
            <label class="photo-studio__field">
              <span>{{ '暗角' }} {{ options.vignette }}%</span>
              <input v-model.number="options.vignette" type="range" min="0" max="100" />
            </label>
          </section>

          <section class="photo-studio__control-group">
            <h2>{{ '导出' }}</h2>
            <label class="photo-studio__field">
              <span>{{ '质量' }} {{ options.outputQuality }}%</span>
              <input v-model.number="options.outputQuality" type="range" min="50" max="100" />
            </label>
            <label class="photo-studio__field">
              <span>{{ '最长边' }} {{ options.maxEdge }}px</span>
              <input v-model.number="options.maxEdge" type="range" min="800" max="4000" step="100" />
            </label>
            <button type="button" class="photo-studio__btn" @click="handleResetOptions">
              {{ '重置参数' }}
            </button>
          </section>
        </aside>
      </div>
    </div>
  </ToolLayout>
</template>

<style scoped>
.photo-studio {
  min-height: 560px;
}

.photo-studio__loading {
  margin-top: 1rem;
  color: var(--color-text-secondary);
}

.photo-studio__workspace {
  display: grid;
  grid-template-columns: 210px minmax(0, 1fr) 280px;
  gap: 1rem;
}

.photo-studio__library,
.photo-studio__controls,
.photo-studio__preview-panel {
  min-width: 0;
}

.photo-studio__library-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin-bottom: 0.75rem;
  font-size: 0.875rem;
}

.photo-studio__link-btn {
  border: 0;
  background: transparent;
  color: var(--color-primary);
  cursor: pointer;
  font-size: 0.8125rem;
}

.photo-studio__thumb-grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 0.5rem;
  max-height: 620px;
  overflow: auto;
  padding-right: 0.25rem;
}

.photo-studio__thumb {
  display: flex;
  min-width: 0;
  cursor: pointer;
  flex-direction: column;
  gap: 0.35rem;
  border: 1px solid var(--color-border);
  border-radius: var(--radius-md);
  background: var(--color-card-bg);
  padding: 0.35rem;
  text-align: left;
}

.photo-studio__thumb--active {
  border-color: var(--color-primary);
  box-shadow: 0 0 0 2px color-mix(in srgb, var(--color-primary) 18%, transparent);
}

.photo-studio__thumb img {
  aspect-ratio: 1;
  width: 100%;
  border-radius: var(--radius-sm);
  object-fit: cover;
}

.photo-studio__thumb span {
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  color: var(--color-text-secondary);
  font-size: 0.6875rem;
}

.photo-studio__preview {
  position: relative;
  display: flex;
  min-height: 520px;
  align-items: center;
  justify-content: center;
  overflow: hidden;
  border: 1px solid var(--color-border);
  border-radius: var(--radius-lg);
  background:
    linear-gradient(45deg, #eef1f4 25%, transparent 25%),
    linear-gradient(-45deg, #eef1f4 25%, transparent 25%),
    linear-gradient(45deg, transparent 75%, #eef1f4 75%),
    linear-gradient(-45deg, transparent 75%, #eef1f4 75%);
  background-color: #ffffff;
  background-position: 0 0, 0 8px, 8px -8px, -8px 0;
  background-size: 16px 16px;
}

.photo-studio__preview img {
  max-height: 100%;
  max-width: 100%;
  object-fit: contain;
}

.photo-studio__preview-empty {
  color: var(--color-text-secondary);
  font-size: 0.875rem;
}

.photo-studio__preview-badge {
  position: absolute;
  right: 0.75rem;
  top: 0.75rem;
  border-radius: var(--radius-sm);
  background: rgba(32, 33, 36, 0.76);
  color: #ffffff;
  font-size: 0.75rem;
  padding: 0.3rem 0.55rem;
}

.photo-studio__error {
  color: var(--color-danger);
  font-size: 0.8125rem;
}

.photo-studio__actions {
  display: flex;
  flex-wrap: wrap;
  gap: 0.75rem;
  margin-top: 1rem;
}

.photo-studio__controls {
  display: flex;
  max-height: 680px;
  flex-direction: column;
  gap: 1rem;
  overflow: auto;
  padding-right: 0.25rem;
}

.photo-studio__control-group {
  border: 1px solid var(--color-border);
  border-radius: var(--radius-md);
  padding: 0.875rem;
}

.photo-studio__control-group h2 {
  margin: 0 0 0.75rem;
  font-size: 0.9rem;
}

.photo-studio__segmented {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 0.4rem;
  margin-bottom: 0.75rem;
}

.photo-studio__segmented button {
  cursor: pointer;
  border: 1px solid var(--color-border);
  border-radius: var(--radius-sm);
  background: #ffffff;
  color: var(--color-text);
  padding: 0.45rem 0.5rem;
  font-size: 0.8125rem;
}

.photo-studio__segmented-active {
  border-color: var(--color-primary) !important;
  background: var(--color-primary) !important;
  color: #ffffff !important;
}

.photo-studio__preset-grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 0.45rem;
}

.photo-studio__preset-grid button {
  min-height: 2.2rem;
  cursor: pointer;
  border: 1px solid var(--color-border);
  border-radius: var(--radius-sm);
  background: #ffffff;
  color: var(--color-text);
  padding: 0.4rem 0.45rem;
  font-size: 0.78rem;
  line-height: 1.15;
}

.photo-studio__preset-active {
  border-color: var(--color-primary) !important;
  background: color-mix(in srgb, var(--color-primary) 10%, #ffffff) !important;
  color: var(--color-primary) !important;
  font-weight: 600;
}

.photo-studio__field {
  display: flex;
  flex-direction: column;
  gap: 0.35rem;
  margin-bottom: 0.75rem;
  color: var(--color-text-secondary);
  font-size: 0.8125rem;
}

.photo-studio__field:last-child {
  margin-bottom: 0;
}

.photo-studio__field input {
  width: 100%;
}

.photo-studio__swatches {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 0.5rem;
}

.photo-studio__swatch {
  display: flex;
  align-items: center;
  gap: 0.4rem;
  cursor: pointer;
  border: 1px solid var(--color-border);
  border-radius: var(--radius-sm);
  background: #ffffff;
  padding: 0.45rem;
  color: var(--color-text);
  font-size: 0.8125rem;
}

.photo-studio__swatch span {
  width: 1.1rem;
  height: 1.1rem;
  border: 1px solid var(--color-border);
  border-radius: 999px;
}

.photo-studio__swatch--active {
  border-color: var(--color-primary);
  box-shadow: 0 0 0 2px color-mix(in srgb, var(--color-primary) 16%, transparent);
}

.photo-studio__btn {
  cursor: pointer;
  border: 1px solid var(--color-border);
  border-radius: var(--radius-md);
  background: #ffffff;
  color: var(--color-text);
  padding: 0.625rem 1rem;
  font-weight: 500;
}

.photo-studio__btn--primary {
  border-color: var(--color-primary);
  background: var(--color-primary);
  color: #ffffff;
}

.photo-studio__btn:disabled {
  cursor: not-allowed;
  opacity: 0.55;
}

@media (max-width: 1080px) {
  .photo-studio__workspace {
    grid-template-columns: 180px minmax(0, 1fr);
  }

  .photo-studio__controls {
    grid-column: 1 / -1;
    max-height: none;
  }
}

@media (max-width: 760px) {
  .photo-studio__workspace {
    grid-template-columns: 1fr;
  }

  .photo-studio__thumb-grid {
    grid-template-columns: repeat(3, minmax(0, 1fr));
    max-height: 220px;
  }

  .photo-studio__preview {
    min-height: 360px;
  }
}
</style>
