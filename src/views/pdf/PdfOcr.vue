<template>
  <ToolLayout :title="t('PdfOcr.title')">
    <div class="pdf-ocr flex min-h-[320px] flex-col gap-6">
      <FileUploader accept=".pdf" :multiple="false" :max-files="1" @files-selected="handleFilesSelected" />

      <div
        v-if="isLoadingPdf"
        class="pdf-ocr__status flex items-center gap-2 text-sm text-[var(--color-text-secondary)]"
        role="status"
        aria-live="polite"
      >
        <span
          class="inline-block h-5 w-5 animate-spin rounded-full border-2 border-[var(--color-border)] border-t-[var(--color-primary)]"
        />
        <span>{{ $t('PdfSplit.loadingPdf') }}</span>
      </div>

      <template v-if="pageCount > 0 && !isLoadingPdf">
        <p class="text-sm text-[var(--color-text-secondary)]">
          {{ $t('PdfPages.pageCount', { count: pageCount }) }}
        </p>

        <div class="pdf-ocr__settings flex flex-col gap-4 rounded-lg border border-[var(--color-border)] bg-[var(--color-card-bg)] p-4">
          <div class="flex flex-col gap-1">
            <label class="text-sm font-medium text-[var(--color-text)]" for="pdf-ocr-lang">
              {{ $t('PdfOcr.languageLabel') }}
            </label>
            <select
              id="pdf-ocr-lang"
              v-model="ocrLanguage"
              class="max-w-xs rounded-md border border-[var(--color-border)] bg-white px-3 py-2 text-sm text-[var(--color-text)]"
              :disabled="isRecognizing"
            >
              <option value="chi_sim+eng">{{ $t('PdfOcr.langChiEng') }}</option>
              <option value="eng">{{ $t('PdfOcr.langEng') }}</option>
            </select>
          </div>

          <fieldset class="m-0 flex flex-wrap gap-4 border-0 p-0">
            <legend class="sr-only">{{ $t('PdfToImage.pageRange') }}</legend>
            <label class="flex cursor-pointer items-center gap-2 text-sm text-[var(--color-text)]">
              <input
                v-model="rangeMode"
                type="radio"
                value="all"
                class="text-[var(--color-primary)]"
                :disabled="isRecognizing"
              />
              {{ $t('PdfOcr.pageRangeAll') }}
            </label>
            <label class="flex cursor-pointer items-center gap-2 text-sm text-[var(--color-text)]">
              <input
                v-model="rangeMode"
                type="radio"
                value="custom"
                class="text-[var(--color-primary)]"
                :disabled="isRecognizing"
              />
              {{ $t('PdfOcr.pageRangeCustom') }}
            </label>
          </fieldset>

          <div v-if="rangeMode === 'custom'" class="flex flex-col gap-1">
            <label class="text-sm text-[var(--color-text-secondary)]" for="pdf-ocr-range">
              {{ $t('PdfOcr.rangeInput') }}
            </label>
            <input
              id="pdf-ocr-range"
              v-model="customRangeStr"
              type="text"
              class="max-w-xs rounded-md border border-[var(--color-border)] bg-white px-3 py-2 text-sm text-[var(--color-text)]"
              :disabled="isRecognizing"
              placeholder="1-5"
            />
            <p v-if="rangeError" class="text-xs text-[var(--color-danger)]">
              {{ $t('PdfOcr.invalidRange') }}
            </p>
          </div>

          <button
            type="button"
            class="w-fit rounded-md bg-[var(--color-primary)] px-4 py-2 text-sm font-medium text-white hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-50"
            :disabled="!canRecognize"
            @click="handleRecognize"
          >
            {{ isRecognizing ? $t('PdfOcr.recognizing') : $t('PdfOcr.recognizeButton') }}
          </button>
        </div>

        <div
          v-if="isRecognizing"
          class="pdf-ocr__progress flex flex-col gap-2 text-sm text-[var(--color-text-secondary)]"
          role="status"
          aria-live="polite"
        >
          <div class="flex items-center gap-2">
            <span
              class="inline-block h-5 w-5 shrink-0 animate-spin rounded-full border-2 border-[var(--color-border)] border-t-[var(--color-primary)]"
            />
            <span>{{ $t('PdfOcr.progress', { current: progressCurrent, total: progressTotal }) }}</span>
          </div>
          <div class="h-1.5 w-full max-w-md overflow-hidden rounded-full bg-[var(--color-fill-2)]">
            <div
              class="h-full rounded-full bg-[var(--color-primary)] transition-all"
              :style="{ width: progressPercent }"
            />
          </div>
        </div>

        <div v-if="ocrResults.length > 0" class="pdf-ocr__results flex flex-col gap-4">
          <div class="flex flex-wrap items-center gap-3">
            <button
              type="button"
              class="rounded-md border border-[var(--color-border)] bg-transparent px-3 py-1.5 text-sm text-[var(--color-text)] hover:bg-[var(--color-fill-2)]"
              @click="handleCopyAll"
            >
              {{ $t('PdfOcr.copyAll') }}
            </button>
            <button
              type="button"
              class="rounded-md border border-[var(--color-border)] bg-transparent px-3 py-1.5 text-sm text-[var(--color-text)] hover:bg-[var(--color-fill-2)]"
              @click="handleExportTxt"
            >
              {{ $t('PdfOcr.exportTxt') }}
            </button>
          </div>

          <p
            v-if="feedbackMessage"
            class="text-sm"
            :class="isFeedbackError ? 'text-[var(--color-danger)]' : 'text-[var(--color-success)]'"
          >
            {{ feedbackMessage }}
          </p>

          <div
            v-for="result in ocrResults"
            :key="result.pageNumber"
            class="pdf-ocr__page-result rounded-lg border border-[var(--color-border)] bg-white shadow-sm"
          >
            <div class="flex items-center justify-between border-b border-[var(--color-border)] px-4 py-2">
              <span class="text-sm font-medium text-[var(--color-text)]">
                {{ $t('PdfOcr.pageResult', { page: result.pageNumber, confidence: Math.round(result.confidence) }) }}
              </span>
              <span
                class="rounded-full px-2 py-0.5 text-xs"
                :class="confidenceBadgeClass(result.confidence)"
              >
                {{ confidenceLabel(result.confidence) }}
              </span>
            </div>
            <div class="p-4">
              <p
                v-if="result.text.trim() === ''"
                class="text-sm text-[var(--color-text-secondary)]"
              >
                {{ $t('PdfOcr.noTextFound') }}
              </p>
              <pre
                v-else
                class="m-0 max-h-60 overflow-auto whitespace-pre-wrap break-words font-mono text-sm text-[var(--color-text)]"
              >{{ result.text }}</pre>
            </div>
          </div>
        </div>
      </template>
    </div>
  </ToolLayout>
</template>

<script setup lang="ts">
import { computed, ref } from 'vue'
import { useI18n } from 'vue-i18n'
import { FileUploader } from '@/components/file-uploader'
import { ToolLayout } from '@/components/tool-layout'
import { useFileDownload } from '@/hooks/useFileDownload'
import { loadPdfDocumentFromFile } from '@/utils/pdfSetup'
import { renderPageToBlob } from '@/utils/pdfToImage'
import { recognizePdfPageImages, type OcrPageResult, type OcrProgress } from '@/utils/pdfOcr'
import { parsePageRangeToOneBasedIndices } from '@/utils/pdfToImage'

type RangeMode = 'all' | 'custom'

const { t } = useI18n()
const { downloadBlob } = useFileDownload()

const pdfBuffer = ref<ArrayBuffer | null>(null)
const pageCount = ref(0)
const pdfFileName = ref('')
const isLoadingPdf = ref(false)
const isRecognizing = ref(false)
const ocrLanguage = ref('chi_sim+eng')
const rangeMode = ref<RangeMode>('all')
const customRangeStr = ref('1')
const rangeError = ref(false)
const progressCurrent = ref(0)
const progressTotal = ref(0)
const ocrResults = ref<OcrPageResult[]>([])
const feedbackMessage = ref('')
const isFeedbackError = ref(false)

const RENDER_DPI = 300

const progressPercent = computed(() => {
  if (progressTotal.value === 0) {
    return '0%'
  }
  return `${String(Math.round((progressCurrent.value / progressTotal.value) * 100))}%`
})

const canRecognize = computed(() => {
  if (pdfBuffer.value === null || pageCount.value === 0 || isRecognizing.value || isLoadingPdf.value) {
    return false
  }
  if (rangeMode.value === 'custom') {
    try {
      parsePageRangeToOneBasedIndices(customRangeStr.value, pageCount.value)
      return true
    } catch {
      return false
    }
  }
  return true
})

function confidenceLabel(confidence: number): string {
  if (confidence >= 80) {
    return t('PdfOcr.confidenceHigh')
  }
  if (confidence >= 50) {
    return t('PdfOcr.confidenceMedium')
  }
  return t('PdfOcr.confidenceLow')
}

function confidenceBadgeClass(confidence: number): string {
  if (confidence >= 80) {
    return 'bg-[var(--color-success-1)] text-[var(--color-success-6)]'
  }
  if (confidence >= 50) {
    return 'bg-[var(--color-warning-1)] text-[var(--color-warning-6)]'
  }
  return 'bg-[var(--color-danger-1)] text-[var(--color-danger-6)]'
}

async function handleFilesSelected(files: File[]): Promise<void> {
  const file = files[0]
  if (!file) {
    return
  }
  isLoadingPdf.value = true
  ocrResults.value = []
  feedbackMessage.value = ''
  isFeedbackError.value = false
  try {
    const buffer = await file.arrayBuffer()
    const doc = await loadPdfDocumentFromFile(buffer)
    pageCount.value = doc.numPages
    pdfBuffer.value = buffer
    pdfFileName.value = file.name
    try {
      await doc.destroy()
    } catch (destroyErr: unknown) {
      console.error('Failed to destroy PDF document', destroyErr)
    }
  } catch (error: unknown) {
    console.error('Failed to load PDF', error)
    pdfBuffer.value = null
    pageCount.value = 0
  } finally {
    isLoadingPdf.value = false
  }
}

async function handleRecognize(): Promise<void> {
  const buffer = pdfBuffer.value
  if (!buffer || !canRecognize.value) {
    return
  }

  let pageNumbers: number[]
  if (rangeMode.value === 'all') {
    pageNumbers = Array.from({ length: pageCount.value }, (_, i) => i + 1)
  } else {
    try {
      pageNumbers = parsePageRangeToOneBasedIndices(customRangeStr.value, pageCount.value)
    } catch {
      rangeError.value = true
      return
    }
  }

  rangeError.value = false
  isRecognizing.value = true
  ocrResults.value = []
  feedbackMessage.value = ''
  progressCurrent.value = 0
  progressTotal.value = pageNumbers.length

  try {
    const doc = await loadPdfDocumentFromFile(buffer)

    const pageImages: Array<{ pageNumber: number; blob: Blob }> = []
    for (const pageNum of pageNumbers) {
      const blob = await renderPageToBlob(doc, pageNum, {
        dpi: RENDER_DPI,
        format: 'image/png',
      })
      pageImages.push({ pageNumber: pageNum, blob })
    }

    try {
      await doc.destroy()
    } catch (destroyErr: unknown) {
      console.error('Failed to destroy PDF document', destroyErr)
    }

    ocrResults.value = await recognizePdfPageImages(
      pageImages,
      ocrLanguage.value,
      (progress: OcrProgress) => {
        progressCurrent.value = progress.currentPage
        progressTotal.value = progress.totalPages
      },
    )
  } catch (error: unknown) {
    console.error('OCR recognition failed', error)
    feedbackMessage.value = t('GlobalStatus.error')
    isFeedbackError.value = true
  } finally {
    isRecognizing.value = false
    progressCurrent.value = 0
    progressTotal.value = 0
  }
}

function getAllText(): string {
  return ocrResults.value
    .map((result: OcrPageResult) => `--- ${t('PdfOcr.pageResult', { page: result.pageNumber, confidence: Math.round(result.confidence) })} ---\n${result.text}`)
    .join('\n\n')
}

async function handleCopyAll(): Promise<void> {
  const text = getAllText()
  if (text.trim() === '') {
    return
  }
  try {
    await navigator.clipboard.writeText(text)
    isFeedbackError.value = false
    feedbackMessage.value = t('PdfOcr.copySuccess')
  } catch (error: unknown) {
    console.error('Clipboard write failed', error)
    isFeedbackError.value = true
    feedbackMessage.value = t('PdfOcr.copyFailed')
  }
}

function handleExportTxt(): void {
  const text = getAllText()
  if (text.trim() === '') {
    return
  }
  const blob = new Blob([text], { type: 'text/plain;charset=utf-8' })
  downloadBlob(blob, t('PdfOcr.exportFileName'))
}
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
