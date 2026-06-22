<script setup lang="ts">
import { ref, computed } from 'vue'
import { useI18n } from 'vue-i18n'
import { ToolLayout } from '@/components/tool-layout'
import { FileUploader } from '@/components/file-uploader'
import { ProgressBar } from '@/components/progress-bar'
import { useBatchProcessing } from '@/hooks/useBatchProcessing'
import { useFileDownload } from '@/hooks/useFileDownload'
import { convertImage, getOutputFileName, formatFileSize, isHeicFile } from '@/utils/imageProcessor'
import type { FileProcessingResult } from '@/types/toolkit'
import type { ImageOutputFormat } from '@/types/image'

const { t } = useI18n()
const { downloadBlob, downloadAsZip } = useFileDownload()

const CONVERTED_IMAGES_ZIP_NAME = 'converted-images.zip'

const selectedFiles = ref<File[]>([])
const outputFormat = ref<ImageOutputFormat>('jpeg')
const quality = ref(85)

const outputFormats: { value: ImageOutputFormat; label: string }[] = [
  { value: 'jpeg', label: 'JPG' },
  { value: 'png', label: 'PNG' },
  { value: 'webp', label: 'WebP' },
]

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

function handleFilesSelected(files: File[]) {
  selectedFiles.value = files
  reset()
}

async function handleConvert() {
  await processFiles(selectedFiles.value, async (file) => {
    return convertImage(file, {
      outputFormat: outputFormat.value,
      quality: quality.value,
    })
  })
}

function handleDownloadSingle(index: number) {
  const item = results.value[index]
  if (item?.result) {
    const outputName = getOutputFileName(item.fileName, outputFormat.value)
    downloadBlob(item.result, outputName)
  }
}

function isDoneWithBlob(
  item: FileProcessingResult<Blob>,
): item is FileProcessingResult<Blob> & { result: Blob } {
  return item.status === 'done' && item.result !== undefined
}

async function handleDownloadAll() {
  const items = results.value.filter(isDoneWithBlob).map(
    (row: FileProcessingResult<Blob> & { result: Blob }) => ({
      fileName: getOutputFileName(row.fileName, outputFormat.value),
      blob: row.result,
    }),
  )
  if (items.length === 0) {
    return
  }
  try {
    await downloadAsZip(items, CONVERTED_IMAGES_ZIP_NAME)
  } catch (error) {
    console.error('Failed to build zip archive for converted images', error)
  }
}

function handleReset() {
  selectedFiles.value = []
  reset()
}
</script>

<template>
  <ToolLayout :title="t('ImageConverter.title')">
    <div class="converter flex flex-col">
      <FileUploader
        v-if="!hasFiles"
        accept="image/*,.heic,.heif,.raw,.avif,.tiff,.bmp,.svg"
        @files-selected="handleFilesSelected"
      />

      <template v-if="hasFiles">
        <div class="converter__settings">
          <div class="converter__field">
            <label class="converter__label">{{ t('ImageConverter.outputFormat') }}</label>
            <div class="converter__formats">
              <button
                v-for="fmt in outputFormats"
                :key="fmt.value"
                type="button"
                class="converter__format-btn"
                :class="{ 'converter__format-btn--active': outputFormat === fmt.value }"
                :disabled="isProcessing"
                @click="outputFormat = fmt.value"
              >
                {{ fmt.label }}
              </button>
            </div>
          </div>

          <div class="converter__field">
            <label class="converter__label">
              {{ t('ImageConverter.quality') }}:
              {{ t('ImageConverter.qualityPercent', { value: quality }) }}
            </label>
            <input
              v-model.number="quality"
              type="range"
              min="1"
              max="100"
              class="converter__slider"
              :disabled="isProcessing || outputFormat === 'png'"
            />
          </div>

          <div class="converter__actions">
            <button
              type="button"
              class="converter__btn converter__btn--primary"
              :disabled="isProcessing"
              @click="handleConvert"
            >
              {{ isProcessing ? t('ImageConverter.converting') : t('ImageConverter.convert') }}
            </button>
            <button type="button" class="converter__btn" @click="handleReset">
              {{ t('GlobalActions.reset') }}
            </button>
          </div>
        </div>

        <ProgressBar
          :current="currentIndex + 1"
          :total="totalCount"
          :status="status"
        />

        <div class="converter__results">
          <div
            v-for="(file, index) in selectedFiles"
            :key="file.name"
            class="converter__file-item"
          >
            <div class="converter__file-info">
              <span class="converter__file-name">{{ file.name }}</span>
              <span class="converter__file-size">{{ formatFileSize(file.size) }}</span>
              <span v-if="isHeicFile(file)" class="converter__heic-warning">
                {{ t('ImageConverter.heicWarning') }}
              </span>
            </div>
            <div v-if="results[index]" class="converter__file-status">
              <template v-if="results[index]?.status === 'done'">
                <span class="converter__success">
                  → {{ formatFileSize(results[index]?.result?.size ?? 0) }}
                </span>
                <span v-if="results[index]?.processingTimeMs" class="converter__time">
                  {{
                    t('ImageConverter.seconds', {
                      value: ((results[index]?.processingTimeMs ?? 0) / 1000).toFixed(1),
                    })
                  }}
                </span>
                <button type="button" class="converter__download-btn" @click="handleDownloadSingle(index)">
                  {{ t('ImageConverter.downloadSingle') }}
                </button>
              </template>
              <template v-else-if="results[index]?.status === 'processing'">
                <span class="converter__processing">{{ t('GlobalActions.processing') }}</span>
              </template>
              <template v-else-if="results[index]?.status === 'error'">
                <span class="converter__error">{{ results[index]?.error?.message }}</span>
              </template>
            </div>
          </div>
        </div>

        <div v-if="isDone && successCount > 1" class="converter__batch-download">
          <button type="button" class="converter__btn converter__btn--primary" @click="handleDownloadAll">
            {{ t('ImageConverter.downloadAll') }}
          </button>
        </div>
      </template>
    </div>
  </ToolLayout>
</template>

<style scoped>
.converter__settings {
  display: flex;
  flex-direction: column;
  gap: 1rem;
  margin-bottom: 1.5rem;
}

.converter__field {
  display: flex;
  flex-direction: column;
  gap: 0.5rem;
}

.converter__label {
  font-size: 0.875rem;
  font-weight: 500;
  color: var(--color-text-secondary);
}

.converter__formats {
  display: flex;
  gap: 0.5rem;
}

.converter__format-btn {
  padding: 0.5rem 1.25rem;
  border: 1px solid var(--color-border);
  border-radius: var(--radius-md);
  background: var(--color-card-bg);
  cursor: pointer;
  font-weight: 500;
  transition: all 0.15s;
}

.converter__format-btn--active {
  border-color: var(--color-primary);
  background: var(--color-primary);
  color: white;
}

.converter__slider {
  width: 100%;
  max-width: 300px;
}

.converter__actions {
  display: flex;
  gap: 0.75rem;
}

.converter__btn {
  padding: 0.625rem 1.5rem;
  border: 1px solid var(--color-border);
  border-radius: var(--radius-md);
  background: var(--color-card-bg);
  cursor: pointer;
  font-weight: 500;
  transition: all 0.15s;
}

.converter__btn:hover {
  background: var(--color-bg);
}

.converter__btn--primary {
  background: var(--color-primary);
  color: white;
  border-color: var(--color-primary);
}

.converter__btn--primary:hover {
  background: var(--color-primary-hover);
}

.converter__btn:disabled {
  opacity: 0.5;
  cursor: not-allowed;
}

.converter__results {
  display: flex;
  flex-direction: column;
  gap: 0.5rem;
  margin-top: 1rem;
}

.converter__file-item {
  display: flex;
  justify-content: space-between;
  align-items: center;
  padding: 0.75rem;
  border: 1px solid var(--color-border);
  border-radius: var(--radius-md);
  font-size: 0.875rem;
}

.converter__file-info {
  display: flex;
  align-items: center;
  gap: 0.75rem;
  flex-wrap: wrap;
}

.converter__file-name {
  font-weight: 500;
}

.converter__file-size {
  color: var(--color-text-secondary);
}

.converter__heic-warning {
  font-size: 0.75rem;
  color: var(--color-warning);
}

.converter__file-status {
  display: flex;
  align-items: center;
  gap: 0.75rem;
}

.converter__success {
  color: var(--color-success);
  font-weight: 500;
}

.converter__time {
  color: var(--color-text-secondary);
  font-size: 0.75rem;
}

.converter__processing {
  color: var(--color-primary);
}

.converter__error {
  color: var(--color-danger);
  font-size: 0.75rem;
}

.converter__download-btn {
  padding: 0.25rem 0.75rem;
  border: 1px solid var(--color-primary);
  border-radius: var(--radius-sm);
  background: transparent;
  color: var(--color-primary);
  cursor: pointer;
  font-size: 0.75rem;
}

.converter__download-btn:hover {
  background: rgba(26, 115, 232, 0.08);
}

.converter__batch-download {
  margin-top: 1.5rem;
  text-align: center;
}
</style>
