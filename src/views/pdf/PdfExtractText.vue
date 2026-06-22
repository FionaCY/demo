<template>
  <ToolLayout :title="t('ToolCard.pdfExtractText')">
    <div class="pdf-extract-text flex min-h-[320px] flex-col gap-4">
      <FileUploader accept=".pdf" :max-files="1" @files-selected="handleFilesSelected" />

      <div
        v-if="pdfDoc"
        class="pdf-extract-text__controls flex flex-col gap-4 rounded-lg border border-[var(--color-border)] bg-[var(--color-card-bg)] p-4"
      >
        <p class="text-sm text-[var(--color-text-secondary)]">
          {{ $t('PdfMerge.totalPages', { count: pageCount }) }}
        </p>

        <fieldset class="m-0 flex flex-wrap gap-4 border-0 p-0">
          <legend class="sr-only">{{ $t('PdfExtractText.title') }}</legend>
          <label class="flex cursor-pointer items-center gap-2 text-sm text-[var(--color-text)]">
            <input
              v-model="extractMode"
              type="radio"
              value="full"
              class="text-[var(--color-primary)]"
              :disabled="isExtracting"
            />
            {{ $t('PdfExtractText.modeFull') }}
          </label>
          <label class="flex cursor-pointer items-center gap-2 text-sm text-[var(--color-text)]">
            <input
              v-model="extractMode"
              type="radio"
              value="page"
              class="text-[var(--color-primary)]"
              :disabled="isExtracting"
            />
            {{ $t('PdfExtractText.modePage') }}
          </label>
        </fieldset>

        <div v-if="extractMode === 'page'" class="flex flex-col gap-3">
          <label class="flex flex-col gap-1 text-sm text-[var(--color-text)]">
            <span>{{ $t('PdfExtractText.pageSelect') }}</span>
            <input
              v-model.number="selectedPage"
              type="number"
              min="1"
              :max="pageCount"
              class="max-w-[120px] rounded-md border border-[var(--color-border)] bg-white px-3 py-2 text-[var(--color-text)]"
              :disabled="isExtracting"
            />
          </label>

          <div
            class="pdf-extract-text__thumbs flex max-h-32 flex-wrap gap-2 overflow-y-auto"
            role="list"
          >
            <button
              v-for="thumb in pageThumbnails"
              :key="thumb.page"
              type="button"
              class="pdf-extract-text__thumb shrink-0 rounded-md border-2 p-0 transition-colors"
              :class="
                thumb.page === selectedPage
                  ? 'border-[var(--color-primary)]'
                  : 'border-transparent hover:border-[var(--color-border)]'
              "
              :disabled="isExtracting"
              :aria-label="$t('PdfExtractText.pageThumbAria', { page: thumb.page })"
              @click="handleSelectPage(thumb.page)"
            >
              <img
                v-if="thumb.dataUrl"
                :src="thumb.dataUrl"
                alt=""
                class="h-20 w-16 rounded object-contain"
              />
              <span
                v-else
                class="flex h-20 w-16 items-center justify-center bg-[var(--color-fill-1)] text-xs text-[var(--color-text-secondary)]"
              >
                {{ thumb.page }}
              </span>
            </button>
          </div>
        </div>

        <button
          type="button"
          class="w-fit rounded-md bg-[var(--color-primary)] px-4 py-2 text-sm font-medium text-white hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-50"
          :disabled="isExtracting"
          @click="handleExtract"
        >
          {{ isExtracting ? $t('PdfExtractText.extracting') : $t('PdfExtractText.extractButton') }}
        </button>

        <div
          v-if="isExtracting"
          class="flex flex-col gap-2 text-sm text-[var(--color-text-secondary)]"
          role="status"
          aria-live="polite"
        >
          <div class="flex items-center gap-2">
            <span
              class="inline-block h-5 w-5 shrink-0 animate-spin rounded-full border-2 border-[var(--color-border)] border-t-[var(--color-primary)]"
            />
            <span>{{ $t('PdfExtractText.extracting') }}</span>
            <span
              v-if="extractMode === 'full' && pageCount > 0"
              class="tabular-nums text-[var(--color-text-3)]"
            >
              {{ progressCurrent }} / {{ pageCount }}
            </span>
          </div>
        </div>
      </div>

      <div
        v-if="extractedText !== null"
        class="pdf-extract-text__result flex flex-col gap-3"
      >
        <div class="flex flex-wrap items-center gap-3">
          <p class="text-sm text-[var(--color-text-secondary)]">
            {{ $t('PdfExtractText.charCount', { count: charCount }) }}
          </p>
          <button
            type="button"
            class="rounded-md border border-[var(--color-border)] bg-transparent px-3 py-1.5 text-sm text-[var(--color-text)] hover:bg-[var(--color-fill-2)] disabled:cursor-not-allowed disabled:opacity-50"
            :disabled="isExtracting || charCount === 0"
            @click="handleCopy"
          >
            {{ $t('PdfExtractText.copyButton') }}
          </button>
          <button
            type="button"
            class="rounded-md border border-[var(--color-border)] bg-transparent px-3 py-1.5 text-sm text-[var(--color-text)] hover:bg-[var(--color-fill-2)] disabled:cursor-not-allowed disabled:opacity-50"
            :disabled="isExtracting || charCount === 0"
            @click="handleExportTxt"
          >
            {{ $t('PdfExtractText.exportTxt') }}
          </button>
        </div>
        <p
          v-if="feedbackMessage"
          class="text-sm"
          :class="isFeedbackError ? 'text-[var(--color-danger)]' : 'text-[var(--color-success)]'"
        >
          {{ feedbackMessage }}
        </p>
        <textarea
          :value="extractedText"
          readonly
          rows="14"
          class="pdf-extract-text__textarea w-full resize-y rounded-md border border-[var(--color-border)] bg-[var(--color-bg-2)] p-3 font-mono text-sm text-[var(--color-text)]"
          :aria-label="$t('PdfExtractText.title')"
        />

        <div
          v-if="isTextEmpty"
          class="rounded-md border border-[var(--color-border)] bg-[var(--color-fill-1)] p-4 text-sm text-[var(--color-text-secondary)]"
        >
          <p class="m-0 text-[var(--color-text)]">{{ $t('PdfExtractText.emptyText') }}</p>
          <p class="mt-2 mb-0">{{ $t('PdfExtractText.emptyHint') }}</p>
          <RouterLink
            :to="{ name: 'pdf-ocr' }"
            class="mt-2 inline-block font-medium text-[var(--color-primary)] underline"
          >
            {{ $t('PdfOcr.title') }}
          </RouterLink>
        </div>
      </div>
    </div>
  </ToolLayout>
</template>

<script setup lang="ts">
import { computed, onUnmounted, ref, shallowRef, watch } from 'vue'
import { RouterLink } from 'vue-router'
import { useI18n } from 'vue-i18n'
import type { PDFDocumentProxy } from 'pdfjs-dist'
import { FileUploader } from '@/components/file-uploader'
import { ToolLayout } from '@/components/tool-layout'
import { useFileDownload } from '@/hooks/useFileDownload'
import { usePdfThumbnail } from '@/hooks/usePdfThumbnail'
import { extractFullText, extractPageText } from '@/utils/pdfTextExtract'
import { loadPdfDocumentFromFile } from '@/utils/pdfSetup'

/** Radio value for extraction scope */
type ExtractMode = 'full' | 'page'

/** Thumbnail slot for page picker */
interface PageThumb {
  /** 1-based page index */
  page: number
  /** PNG data URL or null while loading */
  dataUrl: string | null
}

const { t } = useI18n()
const { downloadBlob } = useFileDownload()
const { renderThumbnail } = usePdfThumbnail(72)

const pdfDoc = shallowRef<PDFDocumentProxy | null>(null)
const sourceFileName = ref('')
const extractMode = ref<ExtractMode>('full')
const selectedPage = ref(1)
const pageThumbnails = ref<PageThumb[]>([])
const isExtracting = ref(false)
const progressCurrent = ref(0)
const extractedText = ref<string | null>(null)
const feedbackMessage = ref('')
const isFeedbackError = ref(false)

const pageCount = computed(() => pdfDoc.value?.numPages ?? 0)

const charCount = computed(() => {
  if (extractedText.value === null) {
    return 0
  }
  return [...extractedText.value].length
})

const isTextEmpty = computed(
  () =>
    extractedText.value !== null &&
    !isExtracting.value &&
    extractedText.value.trim() === '',
)

async function destroyCurrentDoc(): Promise<void> {
  const doc = pdfDoc.value
  pdfDoc.value = null
  if (doc) {
    try {
      await doc.destroy()
    } catch (error: unknown) {
      console.error('Failed to destroy PDF document', error)
    }
  }
}

async function handleFilesSelected(files: File[]): Promise<void> {
  const file = files[0]
  if (!file) {
    return
  }
  feedbackMessage.value = ''
  isFeedbackError.value = false
  extractedText.value = null
  await destroyCurrentDoc()
  pageThumbnails.value = []
  try {
    const buffer = await file.arrayBuffer()
    const doc = await loadPdfDocumentFromFile(buffer)
    pdfDoc.value = doc
    sourceFileName.value = file.name.replace(/\.pdf$/i, '') || 'document'
    selectedPage.value = 1
  } catch (error: unknown) {
    console.error('Failed to load PDF', error)
  }
}

function handleSelectPage(page: number): void {
  selectedPage.value = page
}

async function handleExtract(): Promise<void> {
  const doc = pdfDoc.value
  if (!doc) {
    return
  }
  feedbackMessage.value = ''
  isFeedbackError.value = false
  isExtracting.value = true
  progressCurrent.value = 0
  try {
    if (extractMode.value === 'full') {
      extractedText.value = await extractFullText(doc, ({ currentPage }) => {
        progressCurrent.value = currentPage
      })
    } else {
      const page = Math.min(Math.max(1, Math.floor(selectedPage.value)), doc.numPages)
      selectedPage.value = page
      extractedText.value = (await extractPageText(doc, page)).trim()
    }
  } catch (error: unknown) {
    console.error('Failed to extract PDF text', error)
    extractedText.value = ''
  } finally {
    isExtracting.value = false
    progressCurrent.value = 0
  }
}

async function handleCopy(): Promise<void> {
  const text = extractedText.value ?? ''
  if (text === '') {
    return
  }
  try {
    await navigator.clipboard.writeText(text)
    isFeedbackError.value = false
    feedbackMessage.value = t('PdfExtractText.copied')
  } catch (error: unknown) {
    console.error('Clipboard write failed', error)
    isFeedbackError.value = true
    feedbackMessage.value = t('PdfExtractText.copyFailed')
  }
}

function handleExportTxt(): void {
  const text = extractedText.value ?? ''
  if (text === '') {
    return
  }
  const blob = new Blob([text], { type: 'text/plain;charset=utf-8' })
  const safeName = `${sourceFileName.value || 'extracted'}.txt`
  downloadBlob(blob, safeName)
}

async function loadThumbnails(): Promise<void> {
  const doc = pdfDoc.value
  if (!doc || extractMode.value !== 'page') {
    return
  }
  const n = doc.numPages
  const slots = Array.from({ length: n }, (_, index) => ({
    page: index + 1,
    dataUrl: null as string | null,
  }))
  pageThumbnails.value = slots
  for (let p = 1; p <= n; p++) {
    try {
      const { dataUrl } = await renderThumbnail(doc, p)
      pageThumbnails.value = pageThumbnails.value.map((item: PageThumb) =>
        item.page === p ? { ...item, dataUrl } : item,
      )
    } catch (error: unknown) {
      console.error('Thumbnail render failed', error)
    }
  }
}

watch(
  () => [pdfDoc.value, extractMode.value] as const,
  async () => {
    if (pdfDoc.value && extractMode.value === 'page') {
      await loadThumbnails()
    } else {
      pageThumbnails.value = []
    }
  },
  { immediate: true },
)

watch(pageCount, (count: number) => {
  if (selectedPage.value > count && count > 0) {
    selectedPage.value = count
  }
})

onUnmounted(() => {
  void destroyCurrentDoc()
})
</script>

<style scoped>
.sr-only {
  position: absolute;
  width: 1px;
  height: 1px;
  padding: 0;
  margin: -1px;
  overflow: hidden;
  clip: rect(0, 0, 0, 0);
  white-space: nowrap;
  border-width: 0;
}
</style>
