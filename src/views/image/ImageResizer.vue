<script setup lang="ts">
import { ref, computed } from 'vue'
import { ToolLayout } from '@/components/tool-layout'
import { FileUploader } from '@/components/file-uploader'
import { ProgressBar } from '@/components/progress-bar'
import { ImageToolResultList } from '@/components/image-tool-result-list'
import { useBatchProcessing } from '@/hooks/useBatchProcessing'
import { useFileDownload } from '@/hooks/useFileDownload'
import { useImageResizer, IMAGE_RESIZE_PRESETS } from '@/hooks/useImageResizer'
import { getOutputFileName } from '@/utils/imageProcessor'
import CropEditor from './components/CropEditor.vue'
import type { FileProcessingResult } from '@/types/toolkit'
import type { ImageOutputFormat } from '@/types/image'
import type { CropRect } from '@/utils/imageCropGeometry'

const { downloadBlob, downloadAsZip } = useFileDownload()

const RESIZED_ZIP_NAME = 'resized-images.zip'

const {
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
} = useImageResizer()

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

const selectedFiles = ref<File[]>([])
const activeCropRect = ref<CropRect | null>(null)
const hasFiles = computed(() => selectedFiles.value.length > 0)
const cropFiles = computed(() => selectedFiles.value.slice(0, 1))
const firstFile = computed(() => selectedFiles.value[0] ?? null)
const isCropMode = computed(() => toolMode.value === 'crop')
const hasMultipleFilesInCropMode = computed(() => isCropMode.value && selectedFiles.value.length > 1)

function inferFormat(fileName: string): ImageOutputFormat {
  const ext = fileName.split('.').pop()?.toLowerCase() ?? 'jpeg'
  if (ext === 'png') return 'png'
  if (ext === 'webp') return 'webp'
  return 'jpeg'
}

function handleFilesSelected(files: File[]) {
  selectedFiles.value = files
  activeCropRect.value = null
  reset()
}

async function handleApply() {
  if (toolMode.value === 'crop') {
    if (!firstFile.value || !activeCropRect.value) return
    await processFiles(cropFiles.value, (file) => processCropFile(file, activeCropRect.value as CropRect))
    return
  }
  await processFiles(selectedFiles.value, processOneFile)
}

function handleCropChange(rect: CropRect) {
  activeCropRect.value = rect
}

function handleCropTargetChange(size: { width: number; height: number }) {
  targetWidth.value = size.width
  targetHeight.value = size.height
}

function handleDownloadSingle(index: number) {
  const item = results.value[index]
  if (item?.result) {
    downloadBlob(item.result, getOutputFileName(item.fileName, inferFormat(item.fileName)))
  }
}

type DoneBlobResult = FileProcessingResult<Blob> & { result: Blob }

function isDoneWithBlob(item: FileProcessingResult<Blob>): item is DoneBlobResult {
  return item.status === 'done' && item.result !== undefined
}

async function handleDownloadAll() {
  const items = results.value.filter(isDoneWithBlob).map((r: DoneBlobResult) => ({
    fileName: getOutputFileName(r.fileName, inferFormat(r.fileName)),
    blob: r.result,
  }))
  if (items.length === 0) {
    return
  }
  try {
    await downloadAsZip(items, RESIZED_ZIP_NAME)
  } catch (error) {
    console.error('Failed to build zip archive for resized images', error)
  }
}

function handleReset() {
  selectedFiles.value = []
  activeCropRect.value = null
  reset()
}
</script>

<template>
  <ToolLayout :title="'图片缩放裁剪'">
    <div class="resizer">
      <FileUploader
        v-if="!hasFiles"
        accept="image/*"
        @files-selected="handleFilesSelected"
      />

      <template v-if="hasFiles">
        <div class="resizer__settings">
          <div class="resizer__field">
            <span class="resizer__label">{{ '操作模式' }}</span>
            <div class="resizer__toggle-group">
              <button
                type="button"
                class="resizer__toggle"
                :class="{ 'resizer__toggle--active': toolMode === 'resize' }"
                :disabled="isProcessing"
                @click="toolMode = 'resize'"
              >
                {{ '缩放' }}
              </button>
              <button
                type="button"
                class="resizer__toggle"
                :class="{ 'resizer__toggle--active': toolMode === 'crop' }"
                :disabled="isProcessing"
                @click="toolMode = 'crop'"
              >
                {{ '裁剪' }}
              </button>
            </div>
          </div>

          <div v-if="toolMode === 'resize'" class="resizer__field">
            <span class="resizer__label">{{ '缩放比例' }}</span>
            <div class="resizer__toggle-group">
              <button
                type="button"
                class="resizer__toggle"
                :class="{ 'resizer__toggle--active': sizeInputMode === 'pixel' }"
                :disabled="isProcessing"
                @click="sizeInputMode = 'pixel'"
              >
                {{ '按像素' }}
              </button>
              <button
                type="button"
                class="resizer__toggle"
                :class="{ 'resizer__toggle--active': sizeInputMode === 'percent' }"
                :disabled="isProcessing"
                @click="sizeInputMode = 'percent'"
              >
                {{ '按百分比' }}
              </button>
            </div>
          </div>

          <div v-if="toolMode === 'resize' && sizeInputMode === 'pixel'" class="resizer__row">
            <label class="resizer__label resizer__label--inline">
              {{ '宽度' }}
              <input v-model.number="targetWidth" type="number" min="1" class="resizer__input" :disabled="isProcessing" />
            </label>
            <label class="resizer__label resizer__label--inline">
              {{ '高度' }}
              <input v-model.number="targetHeight" type="number" min="1" class="resizer__input" :disabled="isProcessing" />
            </label>
            <label class="resizer__checkbox">
              <input v-model="keepAspectRatio" type="checkbox" :disabled="isProcessing" />
              {{ '保持宽高比' }}
            </label>
          </div>

          <div v-if="toolMode === 'resize' && sizeInputMode === 'percent'" class="resizer__field">
            <label class="resizer__label">{{ '缩放比例' }}: {{ scalePercent }}%</label>
            <input v-model.number="scalePercent" type="range" min="1" max="200" class="resizer__slider" :disabled="isProcessing" />
          </div>

          <div v-if="toolMode === 'crop'" class="resizer__row">
            <label class="resizer__label resizer__label--inline">
              {{ '宽度' }}
              <input v-model.number="targetWidth" type="number" min="1" class="resizer__input" :disabled="isProcessing" />
            </label>
            <label class="resizer__label resizer__label--inline">
              {{ '高度' }}
              <input v-model.number="targetHeight" type="number" min="1" class="resizer__input" :disabled="isProcessing" />
            </label>
          </div>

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

          <div class="resizer__field">
            <span class="resizer__label">{{ '预设尺寸' }}</span>
            <div class="resizer__presets">
              <button
                v-for="(preset, idx) in IMAGE_RESIZE_PRESETS"
                :key="idx"
                type="button"
                class="resizer__preset-btn"
                :disabled="isProcessing"
                @click="handlePreset(preset)"
              >
                {{ getPresetLabel(preset.labelKey) }}
              </button>
            </div>
          </div>

          <div class="resizer__actions">
            <button class="resizer__btn resizer__btn--primary" type="button" :disabled="isProcessing" @click="handleApply">
              {{ isProcessing ? '处理中...' : '应用' }}
            </button>
            <button class="resizer__btn" type="button" @click="handleReset">{{ '重置' }}</button>
          </div>
        </div>

        <ProgressBar :current="currentIndex + 1" :total="totalCount" :status="status" />

        <ImageToolResultList :files="isCropMode ? cropFiles : selectedFiles" :results="results" @download="handleDownloadSingle" />

        <div v-if="isDone && successCount > 1" class="resizer__batch-download">
          <button class="resizer__btn resizer__btn--primary" type="button" @click="handleDownloadAll">
            {{ '打包下载全部' }}
          </button>
        </div>
      </template>
    </div>
  </ToolLayout>
</template>

<style scoped>
.resizer,
.resizer__settings,
.resizer__field {
  display: flex;
  flex-direction: column;
  gap: 1rem;
}

.resizer__field {
  gap: 0.5rem;
}

.resizer__row {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 1rem;
}

.resizer__label {
  font-size: 0.875rem;
  font-weight: 500;
  color: var(--color-text-secondary);
}

.resizer__label--inline {
  display: flex;
  flex-direction: column;
  gap: 0.25rem;
}

.resizer__input {
  width: 6rem;
  padding: 0.35rem 0.5rem;
  border: 1px solid var(--color-border);
  border-radius: var(--radius-sm);
  background: var(--color-card-bg);
}

.resizer__slider {
  max-width: 20rem;
  width: 100%;
}

.resizer__checkbox {
  display: flex;
  align-items: center;
  gap: 0.35rem;
  font-size: 0.875rem;
  color: var(--color-text);
}

.resizer__notice {
  margin: 0;
  padding: 0.65rem 0.75rem;
  border: 1px solid var(--color-warning);
  border-radius: var(--radius-sm);
  background: color-mix(in srgb, var(--color-warning) 12%, transparent);
  color: var(--color-text);
  font-size: 0.875rem;
}

.resizer__toggle-group,
.resizer__presets,
.resizer__actions {
  display: flex;
  flex-wrap: wrap;
  gap: 0.5rem;
}

.resizer__actions {
  gap: 0.75rem;
}

.resizer__toggle {
  padding: 0.5rem 1rem;
  border: 1px solid var(--color-border);
  border-radius: var(--radius-md);
  background: var(--color-card-bg);
  cursor: pointer;
  font-weight: 500;
}

.resizer__toggle--active {
  border-color: var(--color-primary);
  background: var(--color-primary);
  color: white;
}

.resizer__preset-btn {
  padding: 0.35rem 0.75rem;
  border: 1px solid var(--color-border);
  border-radius: var(--radius-sm);
  background: var(--color-bg);
  cursor: pointer;
  font-size: 0.8125rem;
}

.resizer__preset-btn:hover {
  border-color: var(--color-primary);
}

.resizer__btn {
  padding: 0.625rem 1.5rem;
  border: 1px solid var(--color-border);
  border-radius: var(--radius-md);
  background: var(--color-card-bg);
  cursor: pointer;
  font-weight: 500;
}

.resizer__btn--primary {
  background: var(--color-primary);
  color: white;
  border-color: var(--color-primary);
}

.resizer__btn:disabled {
  opacity: 0.5;
  cursor: not-allowed;
}

.resizer__batch-download {
  margin-top: 1.5rem;
  text-align: center;
}
</style>
