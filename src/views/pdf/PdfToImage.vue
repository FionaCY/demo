<template>
  <ToolLayout :title="t('PdfToImage.title')">
    <div class="pdf-to-image flex min-h-[320px] flex-col gap-6">
      <FileUploader accept=".pdf" :multiple="false" :max-files="1" @files-selected="handleFilesSelected" />

      <p v-if="errorMessage" class="pdf-to-image__error text-sm text-[var(--color-danger)]" role="alert">
        {{ errorMessage }}
      </p>

      <div
        v-if="pdfDoc"
        class="pdf-to-image__settings flex flex-col gap-5 rounded-lg border border-[var(--color-border)] bg-white p-4 shadow-sm"
      >
        <fieldset class="pdf-to-image__fieldset m-0 min-w-0 border-0 p-0">
          <legend class="pdf-to-image__legend mb-2 text-sm font-medium text-[var(--color-text)]">
            {{ t('PdfToImage.dpiLabel') }}
          </legend>
          <div class="pdf-to-image__dpi-row flex flex-wrap gap-4">
            <label
              v-for="dpiOption in DPI_OPTIONS"
              :key="dpiOption"
              class="pdf-to-image__radio-label flex cursor-pointer items-center gap-2 text-sm text-[var(--color-text)]"
            >
              <input
                v-model.number="selectedDpi"
                type="radio"
                class="pdf-to-image__radio"
                name="pdf-to-image-dpi"
                :value="dpiOption"
                :disabled="isExporting"
              />
              <span>{{ dpiOption }}</span>
            </label>
          </div>
        </fieldset>

        <fieldset class="pdf-to-image__fieldset m-0 min-w-0 border-0 p-0">
          <legend class="pdf-to-image__legend mb-2 text-sm font-medium text-[var(--color-text)]">
            {{ t('PdfToImage.formatLabel') }}
          </legend>
          <div class="pdf-to-image__format-row flex flex-wrap gap-4">
            <label class="pdf-to-image__radio-label flex cursor-pointer items-center gap-2 text-sm text-[var(--color-text)]">
              <input
                v-model="imageFormat"
                type="radio"
                class="pdf-to-image__radio"
                name="pdf-to-image-format"
                value="image/png"
                :disabled="isExporting"
              />
              <span>{{ t('PdfToImage.formatPng') }}</span>
            </label>
            <label class="pdf-to-image__radio-label flex cursor-pointer items-center gap-2 text-sm text-[var(--color-text)]">
              <input
                v-model="imageFormat"
                type="radio"
                class="pdf-to-image__radio"
                name="pdf-to-image-format"
                value="image/jpeg"
                :disabled="isExporting"
              />
              <span>{{ t('PdfToImage.formatJpeg') }}</span>
            </label>
          </div>
        </fieldset>

        <fieldset class="pdf-to-image__fieldset m-0 min-w-0 border-0 p-0">
          <legend class="pdf-to-image__legend mb-2 text-sm font-medium text-[var(--color-text)]">
            {{ t('PdfToImage.pageRange') }}
          </legend>
          <div class="pdf-to-image__range-row flex flex-col gap-3">
            <label class="pdf-to-image__radio-label flex cursor-pointer items-center gap-2 text-sm text-[var(--color-text)]">
              <input
                v-model="pageRangeMode"
                type="radio"
                class="pdf-to-image__radio"
                name="pdf-to-image-range"
                value="all"
                :disabled="isExporting"
              />
              <span>{{ t('PdfToImage.allPages') }}</span>
            </label>
            <label class="pdf-to-image__radio-label flex cursor-pointer items-center gap-2 text-sm text-[var(--color-text)]">
              <input
                v-model="pageRangeMode"
                type="radio"
                class="pdf-to-image__radio"
                name="pdf-to-image-range"
                value="custom"
                :disabled="isExporting"
              />
              <span>{{ t('PdfToImage.customRange') }}</span>
            </label>
            <div v-if="pageRangeMode === 'custom'" class="pdf-to-image__range-input-wrap pl-6">
              <label class="pdf-to-image__range-label block text-xs text-[var(--color-text-secondary)]">
                {{ t('PdfToImage.rangeInput') }}
              </label>
              <input
                v-model="customRangeStr"
                type="text"
                class="pdf-to-image__range-field mt-1 w-full max-w-xs rounded-md border border-[var(--color-border)] px-3 py-2 text-sm text-[var(--color-text)]"
                :disabled="isExporting"
                placeholder="1-5"
              />
            </div>
          </div>
        </fieldset>

        <div class="pdf-to-image__preview rounded-lg border border-[var(--color-border)] bg-[var(--color-fill-1)] p-3">
          <p class="pdf-to-image__preview-title mb-2 text-xs font-medium text-[var(--color-text-secondary)]">
            {{ t('PdfToImage.previewAlt') }}
          </p>
          <div
            class="pdf-to-image__preview-frame flex min-h-[160px] items-center justify-center overflow-auto rounded-md bg-white p-2"
          >
            <span
              v-if="isPreviewLoading || isDocLoading"
              class="pdf-to-image__preview-loading text-sm text-[var(--color-text-secondary)]"
            >
              {{ t('GlobalStatus.loading') }}
            </span>
            <img
              v-else-if="previewUrl"
              :src="previewUrl"
              :alt="t('PdfToImage.previewAlt')"
              class="pdf-to-image__preview-img max-h-[480px] max-w-full object-contain"
            />
          </div>
        </div>

        <p
          v-if="isExporting && exportProgress"
          class="pdf-to-image__progress text-sm text-[var(--color-text-secondary)]"
          role="status"
          aria-live="polite"
        >
          {{ t('PdfToImage.progress', { current: exportProgress.current, total: exportProgress.total }) }}
        </p>

        <p
          v-if="exportPageCount > 1"
          class="pdf-to-image__zip-hint text-xs text-[var(--color-text-secondary)]"
        >
          {{ t('PdfToImage.downloadZip') }}
        </p>

        <button
          type="button"
          class="pdf-to-image__export rounded-md bg-[var(--color-primary)] px-4 py-2 text-sm font-medium text-white hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-50"
          :disabled="!pdfDoc || isExporting || isDocLoading"
          @click="handleExport"
        >
          {{ isExporting ? t('PdfToImage.exporting') : t('PdfToImage.exportButton') }}
        </button>
      </div>

      <div
        v-if="isDocLoading"
        class="pdf-to-image__doc-loading flex items-center gap-2 text-sm text-[var(--color-text-secondary)]"
        role="status"
      >
        <span
          class="pdf-to-image__spinner inline-block h-5 w-5 animate-spin rounded-full border-2 border-[var(--color-border)] border-t-[var(--color-primary)]"
        />
        <span>{{ t('GlobalStatus.loading') }}</span>
      </div>
    </div>
  </ToolLayout>
</template>

<script setup lang="ts">
import { computed, onUnmounted, ref, shallowRef, watch } from 'vue'
import type { PDFDocumentProxy } from 'pdfjs-dist'
import { useI18n } from 'vue-i18n'
import { FileUploader } from '@/components/file-uploader'
import { ToolLayout } from '@/components/tool-layout'
import { useFileDownload } from '@/hooks/useFileDownload'
import { loadPdfDocumentFromFile } from '@/utils/pdfSetup'
import {
  parsePageRangeToOneBasedIndices,
  renderAllPagesToBlobs,
  renderPageToBlob,
  type RenderOptions,
} from '@/utils/pdfToImage'

const { t } = useI18n()
const { downloadBlob, downloadAsZip } = useFileDownload()

/** DPI presets shown in the UI. */
const DPI_OPTIONS = [72, 150, 300] as const

const pdfFile = ref<File | null>(null)
const pdfDoc = shallowRef<PDFDocumentProxy | null>(null)
const isDocLoading = ref(false)
const selectedDpi = ref<number>(150)
const imageFormat = ref<'image/jpeg' | 'image/png'>('image/png')
const pageRangeMode = ref<'all' | 'custom'>('all')
const customRangeStr = ref('1')
const previewUrl = ref<string | null>(null)
const isPreviewLoading = ref(false)
const isExporting = ref(false)
const exportProgress = ref<{ current: number; total: number } | null>(null)
const errorMessage = ref('')

let previewGeneration = 0

const exportPageCount = computed(() => {
  const doc = pdfDoc.value
  if (!doc) {
    return 0
  }
  if (pageRangeMode.value === 'all') {
    return doc.numPages
  }
  try {
    return parsePageRangeToOneBasedIndices(customRangeStr.value, doc.numPages).length
  } catch {
    return 0
  }
})

function stripPdfExtension(fileName: string): string {
  if (fileName.toLowerCase().endsWith('.pdf')) {
    return fileName.slice(0, -4)
  }
  return fileName
}

function buildRenderOptions(): RenderOptions {
  return {
    dpi: selectedDpi.value,
    format: imageFormat.value,
  }
}

async function refreshPreview(): Promise<void> {
  const doc = pdfDoc.value
  if (!doc) {
    if (previewUrl.value) {
      URL.revokeObjectURL(previewUrl.value)
      previewUrl.value = null
    }
    return
  }
  const generation = ++previewGeneration
  isPreviewLoading.value = true
  try {
    const blob = await renderPageToBlob(doc, 1, buildRenderOptions())
    if (generation !== previewGeneration) {
      return
    }
    if (previewUrl.value) {
      URL.revokeObjectURL(previewUrl.value)
    }
    previewUrl.value = URL.createObjectURL(blob)
  } catch (error) {
    console.error('PdfToImage preview render failed', error)
    if (generation === previewGeneration && previewUrl.value) {
      URL.revokeObjectURL(previewUrl.value)
      previewUrl.value = null
    }
  } finally {
    if (generation === previewGeneration) {
      isPreviewLoading.value = false
    }
  }
}

watch([pdfDoc, selectedDpi, imageFormat], () => {
  void refreshPreview()
})

async function handleFilesSelected(files: File[]): Promise<void> {
  const file = files[0]
  if (!file) {
    return
  }
  errorMessage.value = ''
  previewGeneration += 1
  if (previewUrl.value) {
    URL.revokeObjectURL(previewUrl.value)
    previewUrl.value = null
  }
  if (pdfDoc.value) {
    try {
      await pdfDoc.value.destroy()
    } catch (error) {
      console.error('PdfToImage destroy previous document failed', error)
    }
    pdfDoc.value = null
  }
  pdfFile.value = file
  isDocLoading.value = true
  try {
    pdfDoc.value = await loadPdfDocumentFromFile(file)
  } catch (error) {
    console.error('PdfToImage load PDF failed', error)
    errorMessage.value = t('PdfToImage.exportFailed')
    pdfFile.value = null
  } finally {
    isDocLoading.value = false
  }
}

async function handleExport(): Promise<void> {
  const doc = pdfDoc.value
  const file = pdfFile.value
  if (!doc || !file) {
    return
  }
  let indices: number[]
  try {
    if (pageRangeMode.value === 'all') {
      indices = Array.from({ length: doc.numPages }, (_, index) => index + 1)
    } else {
      indices = parsePageRangeToOneBasedIndices(customRangeStr.value, doc.numPages)
    }
  } catch {
    errorMessage.value = t('PdfToImage.rangeInvalid')
    return
  }
  errorMessage.value = ''
  isExporting.value = true
  exportProgress.value = { current: 0, total: indices.length }
  const options = buildRenderOptions()
  const ext = imageFormat.value === 'image/jpeg' ? 'jpg' : 'png'
  const base = stripPdfExtension(file.name)
  try {
    let blobs: Blob[]
    if (pageRangeMode.value === 'all') {
      blobs = await renderAllPagesToBlobs(doc, options, (current, total) => {
        exportProgress.value = { current, total }
      })
    } else {
      blobs = []
      for (let index = 0; index < indices.length; index++) {
        const pageNumber = indices[index]
        if (pageNumber === undefined) {
          continue
        }
        exportProgress.value = { current: index + 1, total: indices.length }
        const blob = await renderPageToBlob(doc, pageNumber, options)
        blobs.push(blob)
      }
    }
    if (blobs.length === 1) {
      const onlyPage = indices[0]
      const pageLabel = onlyPage !== undefined ? String(onlyPage).padStart(3, '0') : '001'
      const firstBlob = blobs[0]
      if (firstBlob) {
        downloadBlob(firstBlob, `${base}-p${pageLabel}.${ext}`)
      }
    } else {
      const items = blobs.map((blob, index) => {
        const pageNumber = indices[index] ?? index + 1
        return {
          fileName: `${base}-p${String(pageNumber).padStart(3, '0')}.${ext}`,
          blob,
        }
      })
      await downloadAsZip(items, `${base}-images.zip`)
    }
  } catch (error) {
    console.error('PdfToImage export failed', error)
    errorMessage.value = t('PdfToImage.exportFailed')
  } finally {
    isExporting.value = false
    exportProgress.value = null
  }
}

onUnmounted(() => {
  previewGeneration += 1
  if (previewUrl.value) {
    URL.revokeObjectURL(previewUrl.value)
  }
  if (pdfDoc.value) {
    void pdfDoc.value.destroy().catch((error: unknown) => {
      console.error('PdfToImage destroy on unmount failed', error)
    })
  }
})
</script>

<style scoped>
.pdf-to-image__radio {
  accent-color: var(--color-primary);
}
</style>
