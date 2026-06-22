<script setup lang="ts">
import { ref, computed } from 'vue'
import { useI18n } from 'vue-i18n'
import { ToolLayout } from '@/components/tool-layout'
import { FileUploader } from '@/components/file-uploader'
import { ProgressBar } from '@/components/progress-bar'
import { ImageToolResultList } from '@/components/image-tool-result-list'
import { useBatchProcessing } from '@/hooks/useBatchProcessing'
import { useFileDownload } from '@/hooks/useFileDownload'
import { useImageResizer, IMAGE_RESIZE_PRESETS } from '@/hooks/useImageResizer'
import { getOutputFileName } from '@/utils/imageProcessor'
import type { FileProcessingResult } from '@/types/toolkit'
import type { ImageOutputFormat } from '@/types/image'

const { t } = useI18n()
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
const hasFiles = computed(() => selectedFiles.value.length > 0)

function inferFormat(fileName: string): ImageOutputFormat {
  const ext = fileName.split('.').pop()?.toLowerCase() ?? 'jpeg'
  if (ext === 'png') return 'png'
  if (ext === 'webp') return 'webp'
  return 'jpeg'
}

function handleFilesSelected(files: File[]) {
  selectedFiles.value = files
  reset()
}

async function handleApply() {
  await processFiles(selectedFiles.value, processOneFile)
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
  reset()
}
</script>

<template>
  <ToolLayout :title="t('ImageResizer.title')">
    <div class="resizer">
      <FileUploader
        v-if="!hasFiles"
        accept="image/*"
        @files-selected="handleFilesSelected"
      />

      <template v-if="hasFiles">
        <div class="resizer__settings">
          <div class="resizer__field">
            <span class="resizer__label">{{ t('ImageResizer.mode') }}</span>
            <div class="resizer__toggle-group">
              <button
                type="button"
                class="resizer__toggle"
                :class="{ 'resizer__toggle--active': toolMode === 'resize' }"
                :disabled="isProcessing"
                @click="toolMode = 'resize'"
              >
                {{ t('ImageResizer.resize') }}
              </button>
              <button
                type="button"
                class="resizer__toggle"
                :class="{ 'resizer__toggle--active': toolMode === 'crop' }"
                :disabled="isProcessing"
                @click="toolMode = 'crop'"
              >
                {{ t('ImageResizer.crop') }}
              </button>
            </div>
          </div>

          <div v-if="toolMode === 'resize'" class="resizer__field">
            <span class="resizer__label">{{ t('ImageResizer.percentage') }}</span>
            <div class="resizer__toggle-group">
              <button
                type="button"
                class="resizer__toggle"
                :class="{ 'resizer__toggle--active': sizeInputMode === 'pixel' }"
                :disabled="isProcessing"
                @click="sizeInputMode = 'pixel'"
              >
                {{ t('ImageResizer.inputModePixel') }}
              </button>
              <button
                type="button"
                class="resizer__toggle"
                :class="{ 'resizer__toggle--active': sizeInputMode === 'percent' }"
                :disabled="isProcessing"
                @click="sizeInputMode = 'percent'"
              >
                {{ t('ImageResizer.inputModePercent') }}
              </button>
            </div>
          </div>

          <div v-if="toolMode === 'resize' && sizeInputMode === 'pixel'" class="resizer__row">
            <label class="resizer__label resizer__label--inline">
              {{ t('ImageResizer.width') }}
              <input v-model.number="targetWidth" type="number" min="1" class="resizer__input" :disabled="isProcessing" />
            </label>
            <label class="resizer__label resizer__label--inline">
              {{ t('ImageResizer.height') }}
              <input v-model.number="targetHeight" type="number" min="1" class="resizer__input" :disabled="isProcessing" />
            </label>
            <label class="resizer__checkbox">
              <input v-model="keepAspectRatio" type="checkbox" :disabled="isProcessing" />
              {{ t('ImageResizer.keepRatio') }}
            </label>
          </div>

          <div v-if="toolMode === 'resize' && sizeInputMode === 'percent'" class="resizer__field">
            <label class="resizer__label">{{ t('ImageResizer.percentage') }}: {{ scalePercent }}%</label>
            <input v-model.number="scalePercent" type="range" min="1" max="200" class="resizer__slider" :disabled="isProcessing" />
          </div>

          <div v-if="toolMode === 'crop'" class="resizer__row">
            <label class="resizer__label resizer__label--inline">
              {{ t('ImageResizer.width') }}
              <input v-model.number="targetWidth" type="number" min="1" class="resizer__input" :disabled="isProcessing" />
            </label>
            <label class="resizer__label resizer__label--inline">
              {{ t('ImageResizer.height') }}
              <input v-model.number="targetHeight" type="number" min="1" class="resizer__input" :disabled="isProcessing" />
            </label>
          </div>

          <div class="resizer__field">
            <span class="resizer__label">{{ t('ImageResizer.presets') }}</span>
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
              {{ isProcessing ? t('ImageResizer.processing') : t('ImageResizer.apply') }}
            </button>
            <button class="resizer__btn" type="button" @click="handleReset">{{ t('GlobalActions.reset') }}</button>
          </div>
        </div>

        <ProgressBar :current="currentIndex + 1" :total="totalCount" :status="status" />

        <ImageToolResultList :files="selectedFiles" :results="results" @download="handleDownloadSingle" />

        <div v-if="isDone && successCount > 1" class="resizer__batch-download">
          <button class="resizer__btn resizer__btn--primary" type="button" @click="handleDownloadAll">
            {{ t('ImageResizer.downloadAll') }}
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
