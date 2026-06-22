<template>
  <ToolLayout :title="t('ToolCard.pdfMerge')">
    <div class="pdf-merge flex min-h-[320px] flex-col gap-6">
      <FileUploader accept=".pdf" multiple @files-selected="handleFilesSelected" />

      <p
        v-if="sources.length > 0"
        class="pdf-merge__hint text-sm text-[var(--color-text-secondary)]"
      >
        {{ $t('PdfMerge.dragHint') }}
      </p>

      <VueDraggable
        v-model="sources"
        class="pdf-merge__list flex flex-col gap-3"
        handle=".pdf-merge__drag-handle"
        :disabled="isLoading || isMerging"
      >
        <div
          v-for="item in sources"
          :key="item.source.id"
          class="pdf-merge__card flex flex-row items-stretch gap-3 rounded-lg border border-[var(--color-border)] bg-white p-3 shadow-sm"
        >
          <button
            type="button"
            class="pdf-merge__drag-handle flex shrink-0 cursor-grab touch-none flex-col items-center justify-center rounded-md border-0 bg-[var(--color-fill-1)] px-2 py-1 text-[var(--color-text-secondary)] active:cursor-grabbing"
            :aria-label="$t('PdfMerge.dragHint')"
          >
            <span class="pdf-merge__grip grid grid-cols-2 gap-0.5" aria-hidden="true">
              <span class="pdf-merge__grip-dot h-1 w-1 rounded-full bg-current" />
              <span class="pdf-merge__grip-dot h-1 w-1 rounded-full bg-current" />
              <span class="pdf-merge__grip-dot h-1 w-1 rounded-full bg-current" />
              <span class="pdf-merge__grip-dot h-1 w-1 rounded-full bg-current" />
              <span class="pdf-merge__grip-dot h-1 w-1 rounded-full bg-current" />
              <span class="pdf-merge__grip-dot h-1 w-1 rounded-full bg-current" />
            </span>
          </button>

          <div
            class="pdf-merge__thumb flex h-20 w-16 shrink-0 items-center justify-center overflow-hidden rounded-md bg-[var(--color-fill-1)]"
          >
            <img
              v-if="item.thumbnail"
              :src="item.thumbnail.dataUrl"
              alt=""
              class="pdf-merge__thumb-img max-h-full max-w-full object-contain"
            />
            <span v-else class="pdf-merge__thumb-fallback text-xs text-[var(--color-text-secondary)]">
              {{ $t('PdfMerge.noPreview') }}
            </span>
          </div>

          <div class="pdf-merge__meta min-w-0 flex-1">
            <p class="pdf-merge__name truncate text-sm font-medium text-[var(--color-text)]">
              {{ item.source.fileName }}
            </p>
            <p class="pdf-merge__pages mt-1 text-xs text-[var(--color-text-secondary)]">
              {{ $t('PdfMerge.pageCount', { count: item.source.pageCount }) }}
            </p>
          </div>

          <button
            type="button"
            class="pdf-merge__remove shrink-0 self-center rounded-md border border-[var(--color-border)] bg-transparent px-3 py-1.5 text-sm text-[var(--color-danger)] hover:bg-[var(--color-fill-2)]"
            :disabled="isMerging"
            @click="handleRemoveSource(item.source.id)"
          >
            {{ $t('PdfMerge.removeFile') }}
          </button>
        </div>
      </VueDraggable>

      <div
        class="pdf-merge__action-bar sticky bottom-0 z-[1] -mx-2 flex flex-wrap items-center gap-3 border-t border-[var(--color-border)] bg-[var(--color-card-bg)] px-2 py-4 sm:-mx-0"
      >
        <p class="pdf-merge__total mr-auto text-sm text-[var(--color-text-secondary)]">
          {{ $t('PdfMerge.totalPages', { count: totalPages }) }}
        </p>
        <button
          type="button"
          class="rounded-md border border-[var(--color-border)] bg-transparent px-4 py-2 text-sm text-[var(--color-text)] hover:bg-[var(--color-fill-2)] disabled:cursor-not-allowed disabled:opacity-50"
          :disabled="sources.length === 0 || isMerging || isLoading"
          @click="handleClearAll"
        >
          {{ $t('PdfMerge.clearAll') }}
        </button>
        <button
          type="button"
          class="rounded-md bg-[var(--color-primary)] px-4 py-2 text-sm font-medium text-white hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-50"
          :disabled="!canMerge || isLoading"
          @click="handleMerge"
        >
          {{ isMerging ? $t('PdfMerge.merging') : $t('PdfMerge.mergeButton') }}
        </button>
        <p v-if="sources.length === 1" class="w-full text-xs text-[var(--color-text-secondary)]">
          {{ $t('PdfMerge.needAtLeastTwo') }}
        </p>
      </div>

      <div
        v-if="isLoading || isMerging"
        class="pdf-merge__processing flex items-center gap-2 text-sm text-[var(--color-text-secondary)]"
        role="status"
        aria-live="polite"
      >
        <span
          class="pdf-merge__spinner inline-block h-5 w-5 animate-spin rounded-full border-2 border-[var(--color-border)] border-t-[var(--color-primary)]"
        />
        <span>{{ isMerging ? $t('PdfMerge.merging') : $t('PdfMerge.loadingFiles') }}</span>
      </div>
    </div>
  </ToolLayout>
</template>

<script setup lang="ts">
import { computed, ref } from 'vue'
import { useI18n } from 'vue-i18n'
import { VueDraggable } from 'vue-draggable-plus'
import { FileUploader } from '@/components/file-uploader'
import { ToolLayout } from '@/components/tool-layout'
import { useFileDownload } from '@/hooks/useFileDownload'
import { usePdfThumbnail } from '@/hooks/usePdfThumbnail'
import { mergeFullPdfs } from '@/utils/pdfMerge'
import { loadPdfDocumentFromFile } from '@/utils/pdfSetup'
import type { PdfSourceFile, PdfThumbnail } from '@/types/pdf'

interface SourceItem {
  /** Wrapped PDF source for merge order */
  source: PdfSourceFile
  /** First-page preview or null if rendering failed */
  thumbnail: PdfThumbnail | null
}

const { t } = useI18n()
const { downloadBlob } = useFileDownload()
const { renderThumbnail } = usePdfThumbnail()

const sources = ref<SourceItem[]>([])
const isLoading = ref(false)
const isMerging = ref(false)

const totalPages = computed(() =>
  sources.value.reduce((sum: number, item: SourceItem) => sum + item.source.pageCount, 0),
)

const canMerge = computed(
  () => sources.value.length >= 2 && !isMerging.value && !isLoading.value,
)

let nextId = 0

function generateId(): string {
  nextId += 1
  return `src-${String(nextId)}`
}

async function handleFilesSelected(files: File[]): Promise<void> {
  if (files.length === 0) {
    return
  }
  isLoading.value = true
  try {
    for (const file of files) {
      const data = await file.arrayBuffer()
      const doc = await loadPdfDocumentFromFile(data)
      const id = generateId()
      let thumbnail: PdfThumbnail | null = null
      try {
        thumbnail = await renderThumbnail(doc, 1)
      } catch (thumbError) {
        console.error('Failed to render PDF thumbnail', thumbError)
      }

      sources.value = [
        ...sources.value,
        {
          source: {
            id,
            fileName: file.name,
            pageCount: doc.numPages,
            data,
          },
          thumbnail,
        },
      ]
      try {
        await doc.destroy()
      } catch (destroyError: unknown) {
        console.error('Failed to destroy PDF document', destroyError)
      }
    }
  } catch (error) {
    console.error('Failed to load PDF files', error)
  } finally {
    isLoading.value = false
  }
}

function handleRemoveSource(id: string): void {
  sources.value = sources.value.filter((item: SourceItem) => item.source.id !== id)
}

function handleClearAll(): void {
  sources.value = []
}

async function handleMerge(): Promise<void> {
  if (!canMerge.value) {
    return
  }
  isMerging.value = true
  try {
    const pdfSources = sources.value.map((item: SourceItem) => item.source)
    const merged = await mergeFullPdfs(pdfSources)
    const blob = new Blob([merged], { type: 'application/pdf' })
    downloadBlob(blob, t('PdfMerge.downloadFileName'))
  } catch (error) {
    console.error('Failed to merge PDFs', error)
  } finally {
    isMerging.value = false
  }
}
</script>

<style scoped>
.pdf-merge__drag-handle:focus-visible {
  outline: 2px solid var(--color-primary);
  outline-offset: 2px;
}
</style>
