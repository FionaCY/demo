<template>
  <ToolLayout :title="t('PdfPages.title')">
    <div class="pdf-pages flex min-h-[320px] flex-col gap-6">
      <FileUploader accept=".pdf" :multiple="false" :max-files="1" @files-selected="handleFilesSelected" />

      <div
        v-if="isLoadingPdf"
        class="pdf-pages__status flex items-center gap-2 text-sm text-[var(--color-text-secondary)]"
        role="status"
        aria-live="polite"
      >
        <span
          class="inline-block h-5 w-5 animate-spin rounded-full border-2 border-[var(--color-border)] border-t-[var(--color-primary)]"
        />
        <span>{{ $t('PdfPages.loadingPdf') }}</span>
      </div>

      <template v-if="pages.length > 0 && !isLoadingPdf">
        <div class="pdf-pages__toolbar flex flex-wrap items-center gap-3">
          <p class="text-sm text-[var(--color-text-secondary)]">
            {{ $t('PdfPages.pageCount', { count: pages.length }) }}
          </p>
          <button
            type="button"
            class="rounded-md border border-[var(--color-border)] bg-transparent px-3 py-1.5 text-sm text-[var(--color-text)] hover:bg-[var(--color-fill-2)] disabled:cursor-not-allowed disabled:opacity-50"
            :disabled="isSaving"
            @click="handleUndoAll"
          >
            {{ $t('PdfPages.undoAll') }}
          </button>
        </div>

        <p class="text-sm text-[var(--color-text-secondary)]">
          {{ $t('PdfPages.dragHint') }}
        </p>

        <VueDraggable
          v-model="pages"
          class="pdf-pages__grid grid grid-cols-2 gap-4 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5"
          :disabled="isSaving"
        >
          <div
            v-for="(page, idx) in pages"
            :key="page.id"
            class="pdf-pages__card group relative flex cursor-grab flex-col items-center gap-2 rounded-lg border border-[var(--color-border)] bg-white p-2 shadow-sm transition-shadow hover:shadow-md active:cursor-grabbing"
          >
            <div
              class="pdf-pages__thumb relative flex h-36 w-full items-center justify-center overflow-hidden rounded bg-[var(--color-fill-1)]"
            >
              <img
                v-if="page.thumbnail"
                :src="page.thumbnail"
                alt=""
                class="max-h-full max-w-full object-contain transition-transform"
                :style="{ transform: `rotate(${String(page.rotation)}deg)` }"
              />
              <span v-else class="text-xs text-[var(--color-text-secondary)]">
                {{ idx + 1 }}
              </span>
            </div>

            <span class="text-xs text-[var(--color-text-secondary)]">
              {{ $t('PdfPages.pageLabel', { page: idx + 1 }) }}
            </span>

            <div
              class="pdf-pages__actions absolute top-1 right-1 flex gap-1 opacity-0 transition-opacity group-hover:opacity-100"
            >
              <button
                type="button"
                class="pdf-pages__action-btn rounded bg-white/90 p-1 text-[var(--color-text-secondary)] shadow-sm backdrop-blur-sm hover:text-[var(--color-primary)]"
                :aria-label="$t('PdfPages.rotateCcw')"
                :title="$t('PdfPages.rotateCcw')"
                :disabled="isSaving"
                @click.stop="handleRotate(page.id, -90)"
              >
                <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M2.5 2v6h6" /><path d="M2.66 15.57a10 10 0 1 0 .57-8.38L2.5 8" /></svg>
              </button>
              <button
                type="button"
                class="pdf-pages__action-btn rounded bg-white/90 p-1 text-[var(--color-text-secondary)] shadow-sm backdrop-blur-sm hover:text-[var(--color-primary)]"
                :aria-label="$t('PdfPages.rotateCw')"
                :title="$t('PdfPages.rotateCw')"
                :disabled="isSaving"
                @click.stop="handleRotate(page.id, 90)"
              >
                <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M21.5 2v6h-6" /><path d="M21.34 15.57a10 10 0 1 1-.57-8.38L21.5 8" /></svg>
              </button>
              <button
                type="button"
                class="pdf-pages__action-btn rounded bg-white/90 p-1 text-[var(--color-text-secondary)] shadow-sm backdrop-blur-sm hover:text-[var(--color-danger)]"
                :aria-label="$t('PdfPages.deletePage')"
                :title="$t('PdfPages.deletePage')"
                :disabled="isSaving || pages.length <= 1"
                @click.stop="handleDeletePage(page.id)"
              >
                <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M3 6h18" /><path d="M19 6v14c0 1-1 2-2 2H7c-1 0-2-1-2-2V6" /><path d="M8 6V4c0-1 1-2 2-2h4c1 0 2 1 2 2v2" /></svg>
              </button>
            </div>
          </div>
        </VueDraggable>

        <p v-if="errorMessage" class="text-sm text-[var(--color-danger)]" role="alert">
          {{ errorMessage }}
        </p>

        <div class="pdf-pages__action-bar flex flex-wrap items-center gap-3">
          <button
            type="button"
            class="rounded-md bg-[var(--color-primary)] px-4 py-2 text-sm font-medium text-white hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-50"
            :disabled="!hasChanges || isSaving"
            @click="handleSave"
          >
            {{ isSaving ? $t('PdfPages.saving') : $t('PdfPages.saveButton') }}
          </button>
        </div>
      </template>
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
import { loadPdfDocumentFromFile } from '@/utils/pdfSetup'
import { applyPageOperations, type PageOperation } from '@/utils/pdfPageOperations'

interface PageItem {
  /** Stable key for drag list */
  id: string
  /** 0-based index in the original PDF */
  originalIndex: number
  /** Thumbnail data URL */
  thumbnail: string | null
  /** Cumulative clockwise rotation in degrees */
  rotation: number
}

const { t } = useI18n()
const { downloadBlob } = useFileDownload()
const { renderThumbnail } = usePdfThumbnail(160)

const pages = ref<PageItem[]>([])
const originalPages = ref<PageItem[]>([])
const pdfBuffer = ref<ArrayBuffer | null>(null)
const pdfFileName = ref('')
const isLoadingPdf = ref(false)
const isSaving = ref(false)
const errorMessage = ref('')

let nextId = 0

function generateId(): string {
  nextId += 1
  return `pg-${String(nextId)}`
}

const hasChanges = computed(() => {
  if (pages.value.length !== originalPages.value.length) {
    return true
  }
  return pages.value.some((page: PageItem, idx: number) => {
    const orig = originalPages.value[idx]
    return !orig || page.originalIndex !== orig.originalIndex || page.rotation !== orig.rotation
  })
})

async function handleFilesSelected(files: File[]): Promise<void> {
  const file = files[0]
  if (!file) {
    return
  }
  isLoadingPdf.value = true
  errorMessage.value = ''
  pages.value = []
  originalPages.value = []
  try {
    const buffer = await file.arrayBuffer()
    const doc = await loadPdfDocumentFromFile(buffer)
    const count = doc.numPages
    const items: PageItem[] = []
    for (let p = 1; p <= count; p += 1) {
      let thumbUrl: string | null = null
      try {
        const thumb = await renderThumbnail(doc, p)
        thumbUrl = thumb.dataUrl
      } catch (thumbErr: unknown) {
        console.error('Failed to render page thumbnail', thumbErr)
      }
      items.push({
        id: generateId(),
        originalIndex: p - 1,
        thumbnail: thumbUrl,
        rotation: 0,
      })
    }
    try {
      await doc.destroy()
    } catch (destroyErr: unknown) {
      console.error('Failed to destroy PDF document', destroyErr)
    }
    pdfBuffer.value = buffer
    pdfFileName.value = file.name
    pages.value = items
    originalPages.value = items.map((item) => ({ ...item }))
  } catch (error: unknown) {
    console.error('Failed to load PDF', error)
    pdfBuffer.value = null
  } finally {
    isLoadingPdf.value = false
  }
}

function handleRotate(id: string, angleDelta: number): void {
  pages.value = pages.value.map((page: PageItem) =>
    page.id === id ? { ...page, rotation: (page.rotation + angleDelta) % 360 } : page,
  )
}

function handleDeletePage(id: string): void {
  if (pages.value.length <= 1) {
    return
  }
  pages.value = pages.value.filter((page: PageItem) => page.id !== id)
}

function handleUndoAll(): void {
  pages.value = originalPages.value.map((item: PageItem) => ({ ...item }))
}

async function handleSave(): Promise<void> {
  const buffer = pdfBuffer.value
  if (!buffer || pages.value.length === 0) {
    return
  }
  isSaving.value = true
  errorMessage.value = ''
  try {
    const operations: PageOperation[] = pages.value.map((page: PageItem) => ({
      originalIndex: page.originalIndex,
      rotation: page.rotation,
    }))
    const result = await applyPageOperations(buffer, operations)
    const baseName = pdfFileName.value.replace(/\.pdf$/i, '') || 'document'
    downloadBlob(new Blob([result], { type: 'application/pdf' }), `${baseName}-edited.pdf`)
  } catch (error: unknown) {
    console.error('PDF page operations failed', error)
    errorMessage.value = t('PdfPages.saveFailed')
  } finally {
    isSaving.value = false
  }
}
</script>
