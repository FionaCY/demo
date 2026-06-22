<script setup lang="ts">
import { ref } from 'vue'

interface FileUploaderProps {
  /** Accepted file types (e.g. "image/*,.heic,.raw") */
  accept?: string
  /** Maximum number of files allowed */
  maxFiles?: number
  /** Maximum file size in bytes */
  maxFileSize?: number
  /** Allow multiple file selection */
  multiple?: boolean
}

const props = withDefaults(defineProps<FileUploaderProps>(), {
  accept: '*',
  maxFiles: 50,
  maxFileSize: 100 * 1024 * 1024,
  multiple: true,
})

const emit = defineEmits<{
  filesSelected: [files: File[]]
}>()

const isDragOver = ref(false)
const fileInput = ref<HTMLInputElement | null>(null)

function formatSize(bytes: number): string {
  if (bytes >= 1024 * 1024 * 1024) {
    return `${(bytes / (1024 * 1024 * 1024)).toFixed(1)}GB`
  }
  if (bytes >= 1024 * 1024) {
    return `${(bytes / (1024 * 1024)).toFixed(0)}MB`
  }
  if (bytes >= 1024) {
    return `${(bytes / 1024).toFixed(0)}KB`
  }
  return `${bytes}B`
}

function validateFiles(fileList: FileList | null): File[] {
  if (!fileList) {
    return []
  }
  const rawFiles = [...fileList]
  if (rawFiles.length > props.maxFiles) {
    console.error(
      `Selected ${String(rawFiles.length)} files; only the first ${String(props.maxFiles)} are kept.`,
    )
  }
  const files = rawFiles.slice(0, props.maxFiles)
  return files.filter((file) => {
    if (file.size > props.maxFileSize) {
      console.error(
        `File "${file.name}" exceeds max size ${formatSize(props.maxFileSize)}`,
      )
      return false
    }
    return true
  })
}

function handleDragOver(event: DragEvent) {
  event.preventDefault()
  isDragOver.value = true
}

function handleDragLeave() {
  isDragOver.value = false
}

function handleDrop(event: DragEvent) {
  event.preventDefault()
  isDragOver.value = false
  const files = validateFiles(event.dataTransfer?.files ?? null)
  if (files.length > 0) {
    emit('filesSelected', files)
  }
}

function handleClick() {
  fileInput.value?.click()
}

function handleFileChange(event: Event) {
  if (!(event.target instanceof HTMLInputElement)) {
    return
  }
  const target = event.target
  const files = validateFiles(target.files)
  if (files.length > 0) {
    emit('filesSelected', files)
  }
  target.value = ''
}
</script>

<template>
  <div
    class="file-uploader cursor-pointer rounded-[var(--radius-lg)] p-8 text-center transition-colors duration-200"
    :class="{ 'file-uploader--drag-over': isDragOver }"
    @dragover="handleDragOver"
    @dragleave="handleDragLeave"
    @drop="handleDrop"
    @click="handleClick"
  >
    <input
      ref="fileInput"
      type="file"
      :accept="accept"
      :multiple="multiple"
      class="file-uploader__input"
      @change="handleFileChange"
    />
    <div class="file-uploader__content">
      <svg
        class="file-uploader__icon mx-auto mb-4 h-12 w-12"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        stroke-width="2"
        aria-hidden="true"
      >
        <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" />
        <polyline points="17 8 12 3 7 8" />
        <line x1="12" y1="3" x2="12" y2="15" />
      </svg>
      <p class="file-uploader__hint mb-2 text-base">
        {{ $t('FileUploader.dragHint') }}
      </p>
      <p class="file-uploader__accept mb-2 text-sm">
        {{ $t('FileUploader.acceptTypes', { types: accept }) }}
      </p>
      <p class="file-uploader__limits text-sm">
        {{ $t('FileUploader.maxFiles', { max: maxFiles }) }} ·
        {{ $t('FileUploader.maxSize', { size: formatSize(maxFileSize) }) }}
      </p>
    </div>
  </div>
</template>

<style scoped>
.file-uploader {
  border: 2px dashed var(--color-border);
  transition-property: border-color, background-color;
}

.file-uploader:hover,
.file-uploader--drag-over {
  border-color: var(--color-primary);
  background-color: color-mix(in srgb, var(--color-primary) 6%, transparent);
}

.file-uploader__input {
  display: none;
}

.file-uploader__icon {
  color: var(--color-text-secondary);
}

.file-uploader__hint {
  color: var(--color-text);
  margin: 0;
}

.file-uploader__accept {
  color: var(--color-text-secondary);
  margin: 0;
}

.file-uploader__limits {
  color: var(--color-text-secondary);
  margin: 0;
}
</style>
