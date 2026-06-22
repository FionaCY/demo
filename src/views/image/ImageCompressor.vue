<script setup lang="ts">
import { ref, computed } from 'vue'
import { useI18n } from 'vue-i18n'
import { ToolLayout } from '@/components/tool-layout'
import { FileUploader } from '@/components/file-uploader'
import { ProgressBar } from '@/components/progress-bar'
import { useBatchProcessing } from '@/hooks/useBatchProcessing'
import { useFileDownload } from '@/hooks/useFileDownload'
import { compressImage, formatFileSize, getOutputFileName } from '@/utils/imageProcessor'
import type { FileProcessingResult } from '@/types/toolkit'
import type { ImageOutputFormat } from '@/types/image'

const { t } = useI18n()
const { downloadBlob, downloadAsZip } = useFileDownload()

const COMPRESSED_ZIP_NAME = 'compressed-images.zip'

const selectedFiles = ref<File[]>([])
const quality = ref(75)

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

function savedPercent(original: number, compressed: number): number {
  if (original <= 0) return 0
  return Math.max(0, Math.round((1 - compressed / original) * 100))
}

async function handleCompress() {
  await processFiles(selectedFiles.value, async (file) => {
    return compressImage(file, { quality: quality.value })
  })
}

function handleDownloadSingle(index: number) {
  const item = results.value[index]
  if (item?.result) {
    const format = inferFormat(item.fileName)
    downloadBlob(item.result, getOutputFileName(item.fileName, format))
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
    await downloadAsZip(items, COMPRESSED_ZIP_NAME)
  } catch (error) {
    console.error('Failed to build zip archive for compressed images', error)
  }
}

function handleReset() {
  selectedFiles.value = []
  reset()
}
</script>

<template>
  <ToolLayout :title="t('ImageCompressor.title')">
    <div class="compressor">
      <FileUploader
        v-if="!hasFiles"
        accept="image/jpeg,image/png,image/webp"
        @files-selected="handleFilesSelected"
      />

      <template v-if="hasFiles">
        <div class="compressor__settings">
          <div class="compressor__field">
            <label class="compressor__label">
              {{ t('ImageCompressor.quality') }}:
              {{ t('ImageConverter.qualityPercent', { value: quality }) }}
            </label>
            <input
              v-model.number="quality"
              type="range"
              min="1"
              max="100"
              class="compressor__slider"
              :disabled="isProcessing"
            />
          </div>

          <div class="compressor__actions">
            <button
              class="compressor__btn compressor__btn--primary"
              type="button"
              :disabled="isProcessing"
              @click="handleCompress"
            >
              {{ isProcessing ? t('ImageCompressor.compressing') : t('ImageCompressor.compress') }}
            </button>
            <button class="compressor__btn" type="button" @click="handleReset">
              {{ t('GlobalActions.reset') }}
            </button>
          </div>
        </div>

        <ProgressBar
          :current="currentIndex + 1"
          :total="totalCount"
          :status="status"
        />

        <div class="compressor__results">
          <div
            v-for="(file, index) in selectedFiles"
            :key="file.name"
            class="compressor__file-item"
          >
            <div class="compressor__file-info">
              <span class="compressor__file-name">{{ file.name }}</span>
              <span class="compressor__file-size compressor__file-size--muted">
                {{ t('ImageCompressor.originalSize') }}: {{ formatFileSize(file.size) }}
              </span>
            </div>
            <div v-if="results[index]" class="compressor__file-status">
              <template v-if="results[index]?.status === 'done'">
                <span class="compressor__success">
                  {{ t('ImageCompressor.compressedSize') }}:
                  {{ formatFileSize(results[index]?.result?.size ?? 0) }}
                </span>
                <span class="compressor__saved">
                  {{
                    t('ImageCompressor.savedPercent', {
                      percent: savedPercent(file.size, results[index]?.result?.size ?? 0),
                    })
                  }}
                </span>
                <span
                  v-if="results[index]?.processingTimeMs"
                  class="compressor__time compressor__file-size--muted"
                >
                  {{
                    t('ImageConverter.seconds', {
                      value: ((results[index]?.processingTimeMs ?? 0) / 1000).toFixed(1),
                    })
                  }}
                </span>
                <button
                  class="compressor__download-btn"
                  type="button"
                  @click="handleDownloadSingle(index)"
                >
                  {{ t('ImageConverter.downloadSingle') }}
                </button>
              </template>
              <template v-else-if="results[index]?.status === 'processing'">
                <span class="compressor__processing">{{ t('GlobalActions.processing') }}</span>
              </template>
              <template v-else-if="results[index]?.status === 'error'">
                <span class="compressor__error">{{ results[index]?.error?.message }}</span>
              </template>
            </div>
          </div>
        </div>

        <div v-if="isDone && successCount > 1" class="compressor__batch-download">
          <button class="compressor__btn compressor__btn--primary" type="button" @click="handleDownloadAll">
            {{ t('ImageCompressor.downloadAll') }}
          </button>
        </div>
      </template>
    </div>
  </ToolLayout>
</template>

<style scoped>
.compressor {
  display: flex;
  flex-direction: column;
  gap: 1rem;
}

.compressor__settings {
  display: flex;
  flex-direction: column;
  gap: 1rem;
}

.compressor__field {
  display: flex;
  flex-direction: column;
  gap: 0.5rem;
}

.compressor__label {
  font-size: 0.875rem;
  font-weight: 500;
  color: var(--color-text-secondary);
}

.compressor__slider {
  max-width: 20rem;
  width: 100%;
}

.compressor__actions {
  display: flex;
  flex-wrap: wrap;
  gap: 0.75rem;
}

.compressor__btn {
  padding: 0.625rem 1.5rem;
  border: 1px solid var(--color-border);
  border-radius: var(--radius-md);
  background: var(--color-card-bg);
  cursor: pointer;
  font-weight: 500;
}

.compressor__btn:hover {
  background: var(--color-bg);
}

.compressor__btn--primary {
  background: var(--color-primary);
  color: white;
  border-color: var(--color-primary);
}

.compressor__btn--primary:hover {
  background: var(--color-primary-hover);
}

.compressor__btn:disabled {
  opacity: 0.5;
  cursor: not-allowed;
}

.compressor__results {
  margin-top: 1rem;
  display: flex;
  flex-direction: column;
  gap: 0.5rem;
}

.compressor__file-item {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 0.5rem;
  padding: 0.75rem;
  border: 1px solid var(--color-border);
  border-radius: var(--radius-md);
  font-size: 0.875rem;
}

.compressor__file-info {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 0.75rem;
}

.compressor__file-name {
  font-weight: 500;
}

.compressor__file-size--muted {
  color: var(--color-text-secondary);
}

.compressor__file-status {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 0.75rem;
}

.compressor__success {
  font-weight: 500;
  color: var(--color-success);
}

.compressor__saved {
  color: var(--color-text-secondary);
}

.compressor__time {
  font-size: 0.75rem;
}

.compressor__processing {
  color: var(--color-primary);
}

.compressor__error {
  font-size: 0.75rem;
  color: var(--color-danger);
}

.compressor__download-btn {
  padding: 0.25rem 0.75rem;
  border: 1px solid var(--color-primary);
  border-radius: var(--radius-sm);
  background: transparent;
  color: var(--color-primary);
  cursor: pointer;
  font-size: 0.75rem;
}

.compressor__download-btn:hover {
  background: color-mix(in srgb, var(--color-primary) 8%, transparent);
}

.compressor__batch-download {
  margin-top: 1.5rem;
  text-align: center;
}
</style>
