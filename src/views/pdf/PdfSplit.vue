<template>
  <ToolLayout :title="t('PdfSplit.title')">
    <div class="pdf-split flex min-h-[320px] flex-col gap-6">
      <FileUploader accept=".pdf" :max-files="1" :multiple="false" @files-selected="handleFilesSelected" />

      <div
        v-if="isLoadingPdf"
        class="pdf-split__status flex items-center gap-2 text-sm text-[var(--color-text-secondary)]"
        role="status"
        aria-live="polite"
      >
        <span
          class="pdf-split__spinner inline-block h-5 w-5 animate-spin rounded-full border-2 border-[var(--color-border)] border-t-[var(--color-primary)]"
        />
        <span>{{ $t('PdfSplit.loadingPdf') }}</span>
      </div>

      <template v-if="pageCount > 0 && !isLoadingPdf">
        <fieldset class="pdf-split__modes m-0 flex flex-wrap gap-4 border-0 p-0">
          <legend class="sr-only">{{ $t('PdfSplit.title') }}</legend>
          <label
            v-for="opt in modeOptions"
            :key="opt.value"
            class="pdf-split__mode-label flex cursor-pointer items-center gap-2 text-sm text-[var(--color-text)]"
          >
            <input
              v-model="splitMode"
              type="radio"
              name="pdf-split-mode"
              class="pdf-split__mode-input"
              :value="opt.value"
            />
            <span>{{ opt.label }}</span>
          </label>
        </fieldset>

        <div v-if="splitMode === 'range'" class="pdf-split__field flex flex-col gap-1">
          <label class="text-sm font-medium text-[var(--color-text)]" for="pdf-split-range">{{
            $t('PdfSplit.rangeInput')
          }}</label>
          <input
            id="pdf-split-range"
            v-model="rangeInput"
            type="text"
            class="pdf-split__text-input rounded-md border border-[var(--color-border)] bg-white px-3 py-2 text-sm text-[var(--color-text)]"
            autocomplete="off"
          />
        </div>

        <div v-if="splitMode === 'fixed'" class="pdf-split__field flex flex-col gap-1">
          <label class="text-sm font-medium text-[var(--color-text)]" for="pdf-split-fixed">{{
            $t('PdfSplit.fixedInput')
          }}</label>
          <input
            id="pdf-split-fixed"
            v-model="fixedPagesInput"
            type="number"
            min="1"
            step="1"
            class="pdf-split__number-input max-w-[12rem] rounded-md border border-[var(--color-border)] bg-white px-3 py-2 text-sm text-[var(--color-text)]"
          />
        </div>

        <p class="pdf-split__segment-info text-sm text-[var(--color-text-secondary)]">
          {{ $t('PdfSplit.segmentCount', { count: previewSegmentCount }) }}
        </p>

        <PdfSplitThumbnailStrip
          :thumbnails="thumbnails"
          :split-mode="splitMode"
          :segment-by-page-index="segmentByPageIndex"
          :selected-page-index="selectedSinglePage"
          @select-page="handleSelectPage"
        />

        <p v-if="rangeError" class="pdf-split__error text-sm text-[var(--color-danger)]">
          {{ $t('PdfSplit.invalidRange') }}
        </p>
        <p v-if="splitError" class="pdf-split__error text-sm text-[var(--color-danger)]">
          {{ $t('PdfSplit.splitFailed') }}
        </p>

        <div class="pdf-split__action-bar flex flex-wrap items-center gap-3">
          <button
            type="button"
            class="rounded-md bg-[var(--color-primary)] px-4 py-2 text-sm font-medium text-white hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-50"
            :disabled="!canSplit"
            @click="handleSplit"
          >
            {{ isSplitting ? $t('PdfSplit.splitting') : $t('PdfSplit.splitButton') }}
          </button>
        </div>
      </template>
    </div>
  </ToolLayout>
</template>

<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import { FileUploader } from '@/components/file-uploader'
import { PdfSplitThumbnailStrip } from '@/components/pdf-split-thumbnail-strip'
import { ToolLayout } from '@/components/tool-layout'
import { useFileDownload } from '@/hooks/useFileDownload'
import { usePdfThumbnail } from '@/hooks/usePdfThumbnail'
import {
  extractSinglePage,
  parseHumanPageRanges,
  splitByFixedSize,
  splitByRanges,
  type PageRange,
} from '@/utils/pdfSplit'
import { loadPdfDocumentFromFile } from '@/utils/pdfSetup'
import type { PdfThumbnail } from '@/types/pdf'

type SplitMode = 'range' | 'fixed' | 'single'

const { t } = useI18n()
const { downloadBlob, downloadAsZip } = useFileDownload()
const { renderThumbnail } = usePdfThumbnail(112)

const splitMode = ref<SplitMode>('range')
const rangeInput = ref('1-1')
const fixedPagesInput = ref('10')
const pdfBuffer = ref<ArrayBuffer | null>(null)
const pdfFileName = ref('')
const pageCount = ref(0)
const thumbnails = ref<PdfThumbnail[]>([])
const selectedSinglePage = ref<number | null>(null)
const isLoadingPdf = ref(false)
const isSplitting = ref(false)
const rangeError = ref(false)
const splitError = ref(false)

const modeOptions = computed(() => [
  { value: 'range' as const, label: t('PdfSplit.modeRange') },
  { value: 'fixed' as const, label: t('PdfSplit.modeFixed') },
  { value: 'single' as const, label: t('PdfSplit.modeSingle') },
])

const parsedRanges = computed((): PageRange[] | null => {
  if (splitMode.value !== 'range' || pageCount.value === 0) {
    return null
  }
  return parseHumanPageRanges(rangeInput.value, pageCount.value)
})

const fixedChunkSize = computed((): number | null => {
  if (splitMode.value !== 'fixed') {
    return null
  }
  const n = Number.parseInt(fixedPagesInput.value, 10)
  if (!Number.isFinite(n) || n < 1) {
    return null
  }
  return n
})

const segmentByPageIndex = computed((): number[] => {
  const count = pageCount.value
  const out = new Array<number>(count).fill(-1)
  if (count === 0) {
    return out
  }
  if (splitMode.value === 'range') {
    const ranges = parsedRanges.value
    if (!ranges) {
      return out
    }
    ranges.forEach((range: PageRange, segmentIdx: number) => {
      for (let i = range.start; i <= range.end; i += 1) {
        if (i >= 0 && i < count) {
          out[i] = segmentIdx
        }
      }
    })
    return out
  }
  if (splitMode.value === 'fixed') {
    const chunk = fixedChunkSize.value
    if (chunk === null) {
      return out
    }
    for (let i = 0; i < count; i += 1) {
      out[i] = Math.floor(i / chunk)
    }
    return out
  }
  if (selectedSinglePage.value !== null && selectedSinglePage.value >= 0) {
    const idx = selectedSinglePage.value
    if (idx < count) {
      out[idx] = 0
    }
  }
  return out
})

const previewSegmentCount = computed((): number => {
  if (pageCount.value === 0) {
    return 0
  }
  if (splitMode.value === 'range') {
    const ranges = parsedRanges.value
    return ranges ? ranges.length : 0
  }
  if (splitMode.value === 'fixed') {
    const chunk = fixedChunkSize.value
    if (chunk === null) {
      return 0
    }
    return Math.ceil(pageCount.value / chunk)
  }
  return selectedSinglePage.value !== null ? 1 : 0
})

const canSplit = computed(
  () =>
    pdfBuffer.value !== null &&
    pageCount.value > 0 &&
    previewSegmentCount.value > 0 &&
    !rangeError.value &&
    !isSplitting.value &&
    !isLoadingPdf.value,
)

watch([splitMode, rangeInput, fixedPagesInput, pageCount], () => {
  if (splitMode.value === 'range' && pageCount.value > 0) {
    rangeError.value = rangeInput.value.trim() !== '' && parsedRanges.value === null
  } else {
    rangeError.value = false
  }
  splitError.value = false
})

watch(splitMode, (mode: SplitMode) => {
  if (mode !== 'single') {
    selectedSinglePage.value = null
  }
})

function baseNameForDownload(): string {
  const name = pdfFileName.value || 'document'
  return name.toLowerCase().endsWith('.pdf') ? name.slice(0, -4) : name
}

async function handleFilesSelected(files: File[]): Promise<void> {
  const file = files[0]
  if (!file) {
    return
  }
  isLoadingPdf.value = true
  splitError.value = false
  rangeError.value = false
  thumbnails.value = []
  selectedSinglePage.value = null
  try {
    const buffer = await file.arrayBuffer()
    const doc = await loadPdfDocumentFromFile(buffer)
    const count = doc.numPages
    const thumbs: PdfThumbnail[] = []
    for (let p = 1; p <= count; p += 1) {
      try {
        const thumb = await renderThumbnail(doc, p)
        thumbs.push(thumb)
      } catch (thumbErr: unknown) {
        console.error('Failed to render PDF page thumbnail', thumbErr)
        thumbs.push({ dataUrl: '' })
      }
    }
    try {
      await doc.destroy()
    } catch (destroyErr: unknown) {
      console.error('Failed to destroy PDF document', destroyErr)
    }
    pdfBuffer.value = buffer
    pdfFileName.value = file.name
    pageCount.value = count
    thumbnails.value = thumbs
  } catch (error: unknown) {
    console.error('Failed to load PDF', error)
    pdfBuffer.value = null
    pageCount.value = 0
    thumbnails.value = []
  } finally {
    isLoadingPdf.value = false
  }
}

function handleSelectPage(pageIndex: number): void {
  if (splitMode.value !== 'single') {
    return
  }
  selectedSinglePage.value = pageIndex
}

async function handleSplit(): Promise<void> {
  const buffer = pdfBuffer.value
  if (!buffer || !canSplit.value) {
    return
  }
  isSplitting.value = true
  splitError.value = false
  try {
    const base = baseNameForDownload()
    let parts: Uint8Array[] = []
    if (splitMode.value === 'range') {
      const ranges = parsedRanges.value
      if (!ranges) {
        return
      }
      parts = await splitByRanges(buffer, ranges)
    } else if (splitMode.value === 'fixed') {
      const chunk = fixedChunkSize.value
      if (chunk === null) {
        return
      }
      parts = await splitByFixedSize(buffer, chunk)
    } else {
      const idx = selectedSinglePage.value
      if (idx === null) {
        return
      }
      const one = await extractSinglePage(buffer, idx)
      parts = [one]
    }
    if (parts.length === 1) {
      const singlePart = parts[0]
      if (singlePart === undefined) {
        return
      }
      const blob = new Blob([singlePart], { type: 'application/pdf' })
      const suffix =
        splitMode.value === 'single' && selectedSinglePage.value !== null
          ? `-p${String(selectedSinglePage.value + 1)}`
          : '-part1'
      downloadBlob(blob, `${base}${suffix}.pdf`)
    } else {
      const items = parts.map((bytes: Uint8Array, i: number) => ({
        fileName: `${base}-part${String(i + 1).padStart(2, '0')}.pdf`,
        blob: new Blob([bytes], { type: 'application/pdf' }),
      }))
      await downloadAsZip(items, `${base}-split.zip`)
    }
  } catch (error: unknown) {
    console.error('PDF split failed', error)
    splitError.value = true
  } finally {
    isSplitting.value = false
  }
}
</script>

<style scoped>
.pdf-split__mode-input {
  accent-color: var(--color-primary);
}
</style>
