<script setup lang="ts">
import { useI18n } from 'vue-i18n'
import { formatFileSize } from '@/utils/imageProcessor'
import type { FileProcessingResult } from '@/types/toolkit'

const { t } = useI18n()

interface ImageToolResultListProps {
  /**
   * Input files in order
   */
  files: File[]
  /**
   * Batch processing results aligned by index
   */
  results: FileProcessingResult<Blob>[]
}

defineProps<ImageToolResultListProps>()

const emit = defineEmits<{
  download: [index: number]
}>()

function handleDownload(index: number): void {
  emit('download', index)
}
</script>

<template>
  <div class="image-tool-result-list">
    <div
      v-for="(file, index) in files"
      :key="file.name"
      class="image-tool-result-list__item"
    >
      <div class="image-tool-result-list__info">
        <span class="image-tool-result-list__name">{{ file.name }}</span>
        <span class="image-tool-result-list__muted">{{ formatFileSize(file.size) }}</span>
      </div>
      <div v-if="results[index]" class="image-tool-result-list__status">
        <template v-if="results[index]?.status === 'done'">
          <span class="image-tool-result-list__success">
            {{ formatFileSize(results[index]?.result?.size ?? 0) }}
          </span>
          <button
            class="image-tool-result-list__download"
            type="button"
            @click="handleDownload(index)"
          >
            {{ t('ImageConverter.downloadSingle') }}
          </button>
        </template>
        <template v-else-if="results[index]?.status === 'processing'">
          <span class="image-tool-result-list__processing">{{ t('GlobalActions.processing') }}</span>
        </template>
        <template v-else-if="results[index]?.status === 'error'">
          <span class="image-tool-result-list__error">{{ results[index]?.error?.message }}</span>
        </template>
      </div>
    </div>
  </div>
</template>

<style scoped>
.image-tool-result-list {
  margin-top: 1rem;
  display: flex;
  flex-direction: column;
  gap: 0.5rem;
}

.image-tool-result-list__item {
  display: flex;
  flex-wrap: wrap;
  justify-content: space-between;
  gap: 0.5rem;
  padding: 0.75rem;
  border: 1px solid var(--color-border);
  border-radius: var(--radius-md);
  font-size: 0.875rem;
}

.image-tool-result-list__info,
.image-tool-result-list__status {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 0.5rem;
}

.image-tool-result-list__info {
  gap: 0.75rem;
}

.image-tool-result-list__name {
  font-weight: 500;
}

.image-tool-result-list__muted {
  color: var(--color-text-secondary);
}

.image-tool-result-list__success {
  color: var(--color-success);
  font-weight: 500;
}

.image-tool-result-list__processing {
  color: var(--color-primary);
}

.image-tool-result-list__error {
  color: var(--color-danger);
  font-size: 0.75rem;
}

.image-tool-result-list__download {
  padding: 0.25rem 0.75rem;
  border: 1px solid var(--color-primary);
  border-radius: var(--radius-sm);
  background: transparent;
  color: var(--color-primary);
  cursor: pointer;
  font-size: 0.75rem;
}
</style>
