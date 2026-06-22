<template>
  <ToolLayout :title="t('ToolCard.pdfCompress')">
    <div class="pdf-compress flex min-h-[320px] flex-col gap-6">
      <FileUploader accept=".pdf" multiple @files-selected="handleFilesSelected" />

      <fieldset
        class="pdf-compress__levels m-0 flex flex-col gap-3 rounded-lg border border-[var(--color-border)] bg-[var(--color-card-bg)] p-4"
      >
        <legend class="px-1 text-sm font-medium text-[var(--color-text)]">
          {{ $t('PdfCompress.title') }}
        </legend>

        <label
          v-for="opt in levelOptions"
          :key="opt.value"
          class="pdf-compress__level flex cursor-pointer gap-3 rounded-md p-2 hover:bg-[var(--color-fill-2)]"
        >
          <input
            v-model="compressionLevel"
            type="radio"
            name="pdf-compress-level"
            class="pdf-compress__level-input mt-1 shrink-0"
            :value="opt.value"
          />
          <span class="min-w-0">
            <span class="block text-sm font-medium text-[var(--color-text)]">{{ opt.label }}</span>
            <span class="mt-0.5 block text-xs text-[var(--color-text-secondary)]">{{ opt.desc }}</span>
          </span>
        </label>
      </fieldset>

      <ul
        v-if="items.length > 0"
        class="pdf-compress__list m-0 flex list-none flex-col gap-3 p-0"
        role="list"
      >
        <li
          v-for="row in items"
          :key="row.id"
          class="pdf-compress__row flex flex-col gap-2 rounded-lg border border-[var(--color-border)] bg-white p-3 shadow-sm sm:flex-row sm:items-center sm:justify-between"
        >
          <div class="pdf-compress__row-main min-w-0 flex-1">
            <p class="pdf-compress__name truncate text-sm font-medium text-[var(--color-text)]">
              {{ row.fileName }}
            </p>
            <p class="pdf-compress__sizes mt-1 text-xs text-[var(--color-text-secondary)]">
              <span>{{ $t('PdfCompress.beforeSize') }}: {{ formatFileSize(row.originalSize) }}</span>
              <template v-if="row.status === 'done' && row.compressedSize !== undefined">
                <span class="mx-1">·</span>
                <span>{{ $t('PdfCompress.afterSize') }}: {{ formatFileSize(row.compressedSize) }}</span>
                <span class="mx-1">·</span>
                <span>{{ $t('PdfCompress.ratio') }}: {{ formatRatioPercent(row.ratio) }}</span>
                <span v-if="row.savedPercent !== undefined" class="mx-1">·</span>
                <span v-if="row.savedPercent !== undefined" class="text-success-6">
                  {{ $t('PdfCompress.saved', { percent: row.savedPercent }) }}
                </span>
              </template>
            </p>
            <p v-if="row.status === 'error'" class="pdf-compress__err mt-1 text-xs text-[var(--color-danger)]">
              {{ $t('PdfCompress.compressFailed') }}
            </p>
          </div>
          <div class="pdf-compress__row-status shrink-0 text-xs text-[var(--color-text-secondary)]">
            {{ statusLabel(row.status) }}
          </div>
          <button
            type="button"
            class="pdf-compress__remove shrink-0 rounded-md border border-[var(--color-border)] bg-transparent px-3 py-1.5 text-sm text-[var(--color-danger)] hover:bg-[var(--color-fill-2)] disabled:cursor-not-allowed disabled:opacity-50"
            :disabled="isCompressing"
            @click="handleRemoveRow(row.id)"
          >
            {{ $t('PdfCompress.removeFile') }}
          </button>
        </li>
      </ul>

      <div
        class="pdf-compress__action-bar sticky bottom-0 z-[1] -mx-2 flex flex-wrap items-center gap-3 border-t border-[var(--color-border)] bg-[var(--color-card-bg)] px-2 py-4 sm:-mx-0"
      >
        <button
          type="button"
          class="rounded-md border border-[var(--color-border)] bg-transparent px-4 py-2 text-sm text-[var(--color-text)] hover:bg-[var(--color-fill-2)] disabled:cursor-not-allowed disabled:opacity-50"
          :disabled="items.length === 0 || isCompressing"
          @click="handleClearAll"
        >
          {{ $t('PdfCompress.clearAll') }}
        </button>
        <button
          type="button"
          class="rounded-md bg-[var(--color-primary)] px-4 py-2 text-sm font-medium text-white hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-50"
          :disabled="items.length === 0 || isCompressing"
          @click="handleCompressAndDownload"
        >
          {{ isCompressing ? $t('PdfCompress.compressing') : $t('PdfCompress.compressButton') }}
        </button>
      </div>

      <div
        v-if="isCompressing"
        class="pdf-compress__processing flex items-center gap-2 text-sm text-[var(--color-text-secondary)]"
        role="status"
        aria-live="polite"
      >
        <span
          class="pdf-compress__spinner inline-block h-5 w-5 animate-spin rounded-full border-2 border-[var(--color-border)] border-t-[var(--color-primary)]"
        />
        <span>{{ $t('PdfCompress.compressing') }}</span>
      </div>
    </div>
  </ToolLayout>
</template>

<script setup lang="ts">
import { computed, ref } from 'vue'
import { useI18n } from 'vue-i18n'
import { FileUploader } from '@/components/file-uploader'
import { ToolLayout } from '@/components/tool-layout'
import { useFileDownload } from '@/hooks/useFileDownload'
import { compressPdf, type PdfCompressLevel } from '@/utils/pdfCompress'

/** Single file in the compress queue */
interface CompressQueueItem {
  /** Stable list key */
  id: string
  /** Original filename */
  fileName: string
  /** PDF bytes */
  data: ArrayBuffer
  /** Original byte length */
  originalSize: number
  /** UI / pipeline status */
  status: 'idle' | 'compressing' | 'done' | 'error'
  /** Size after compression when done */
  compressedSize?: number
  /** compressedSize / originalSize */
  ratio?: number
  /** Whole percent saved (0–100) for display */
  savedPercent?: number
  /** Output bytes when successful */
  compressedData?: Uint8Array
}

const { t } = useI18n()
const { downloadBlob, downloadAsZip } = useFileDownload()

const items = ref<CompressQueueItem[]>([])
const compressionLevel = ref<PdfCompressLevel>('standard')
const isCompressing = ref(false)

const levelOptions = computed(() => [
  {
    value: 'light' as const,
    label: t('PdfCompress.levelLight'),
    desc: t('PdfCompress.levelLightDesc'),
  },
  {
    value: 'standard' as const,
    label: t('PdfCompress.levelStandard'),
    desc: t('PdfCompress.levelStandardDesc'),
  },
  {
    value: 'deep' as const,
    label: t('PdfCompress.levelDeep'),
    desc: t('PdfCompress.levelDeepDesc'),
  },
])

let nextId = 0

function generateId(): string {
  nextId += 1
  return `cmp-${String(nextId)}`
}

function formatFileSize(bytes: number): string {
  if (bytes >= 1024 * 1024 * 1024) {
    return `${(bytes / (1024 * 1024 * 1024)).toFixed(1)} GB`
  }
  if (bytes >= 1024 * 1024) {
    return `${(bytes / (1024 * 1024)).toFixed(1)} MB`
  }
  if (bytes >= 1024) {
    return `${(bytes / 1024).toFixed(1)} KB`
  }
  return `${String(bytes)} B`
}

/** Format ratio as a percentage of final size relative to original (for display). */
function formatRatioPercent(ratio: number | undefined): string {
  if (ratio === undefined || Number.isNaN(ratio)) {
    return '—'
  }
  return `${Math.round(ratio * 100)}%`
}

function statusLabel(status: CompressQueueItem['status']): string {
  if (status === 'idle') {
    return t('PdfCompress.statusIdle')
  }
  if (status === 'compressing') {
    return t('PdfCompress.statusCompressing')
  }
  if (status === 'done') {
    return t('PdfCompress.statusDone')
  }
  return t('PdfCompress.statusError')
}

function buildCompressedFileName(originalName: string): string {
  const trimmed = originalName.trim()
  const lower = trimmed.toLowerCase()
  if (lower.endsWith('.pdf')) {
    return `${trimmed.slice(0, -4)}-compressed.pdf`
  }
  return `${trimmed}-compressed.pdf`
}

function updateItem(id: string, patch: Partial<CompressQueueItem>): void {
  items.value = items.value.map((row: CompressQueueItem) =>
    row.id === id ? { ...row, ...patch } : row,
  )
}

async function handleFilesSelected(files: File[]): Promise<void> {
  const pdfs = files.filter((file: File) => file.name.toLowerCase().endsWith('.pdf'))
  if (pdfs.length === 0) {
    return
  }
  for (const file of pdfs) {
    try {
      const data = await file.arrayBuffer()
      items.value = [
        ...items.value,
        {
          id: generateId(),
          fileName: file.name,
          data,
          originalSize: data.byteLength,
          status: 'idle',
        },
      ]
    } catch (error: unknown) {
      console.error('Failed to read PDF file', error)
    }
  }
}

function handleRemoveRow(id: string): void {
  items.value = items.value.filter((row: CompressQueueItem) => row.id !== id)
}

function handleClearAll(): void {
  items.value = []
}

async function handleCompressAndDownload(): Promise<void> {
  if (items.value.length === 0 || isCompressing.value) {
    return
  }
  isCompressing.value = true
  const level = compressionLevel.value

  try {
    for (const row of items.value) {
      updateItem(row.id, { status: 'compressing' })
      try {
        const result = await compressPdf(row.data, { level })
        const savedPercent =
          result.originalSize > 0
            ? Math.max(0, Math.round((1 - result.ratio) * 100))
            : undefined
        updateItem(row.id, {
          status: 'done',
          compressedSize: result.compressedSize,
          ratio: result.ratio,
          savedPercent,
          compressedData: result.data,
        })
      } catch (error: unknown) {
        console.error('PDF compression failed', error)
        updateItem(row.id, {
          status: 'error',
          compressedSize: undefined,
          ratio: undefined,
          savedPercent: undefined,
          compressedData: undefined,
        })
      }
    }

    const doneRows = items.value.filter((row: CompressQueueItem) => row.status === 'done' && row.compressedData)
    if (doneRows.length === 0) {
      return
    }

    if (doneRows.length === 1) {
      const only = doneRows[0]
      if (only?.compressedData) {
        const blob = new Blob([new Uint8Array(only.compressedData)], { type: 'application/pdf' })
        downloadBlob(blob, buildCompressedFileName(only.fileName))
      }
      return
    }

    const zipItems = doneRows.map((row: CompressQueueItem) => ({
      fileName: buildCompressedFileName(row.fileName),
      blob: new Blob([new Uint8Array(row.compressedData ?? new Uint8Array(0))], {
        type: 'application/pdf',
      }),
    }))
    await downloadAsZip(zipItems, t('PdfCompress.downloadZipName'))
  } finally {
    isCompressing.value = false
  }
}
</script>

<style scoped>
.pdf-compress__level-input:focus-visible {
  outline: 2px solid var(--color-primary);
  outline-offset: 2px;
}
</style>
