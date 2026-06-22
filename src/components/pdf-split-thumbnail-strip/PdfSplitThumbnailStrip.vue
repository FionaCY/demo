<template>
  <div
    class="pdf-split-thumb-strip__wrap overflow-hidden rounded-lg border border-[var(--color-border)] bg-[var(--color-card-bg)] p-3"
  >
    <div class="pdf-split-thumb-strip__row flex gap-2 overflow-x-auto pb-1">
      <component
        :is="splitMode === 'single' ? 'button' : 'div'"
        v-for="(thumb, pageIdx) in thumbnails"
        :key="pageIdx"
        :type="splitMode === 'single' ? 'button' : undefined"
        class="pdf-split-thumb-strip__item flex w-24 shrink-0 flex-col items-center gap-1 rounded-md border-2 bg-white p-1 text-center"
        :class="itemClasses(pageIdx)"
        @click="splitMode === 'single' ? handleClick(pageIdx) : undefined"
      >
        <img
          v-if="thumb.dataUrl"
          :src="thumb.dataUrl"
          alt=""
          class="pdf-split-thumb-strip__img max-h-28 max-w-full object-contain"
        />
        <span
          v-else
          class="pdf-split-thumb-strip__fallback flex min-h-[5rem] items-center justify-center px-1 text-xxs text-[var(--color-text-secondary)]"
        >
          {{ $t('PdfSplit.noPreview') }}
        </span>
        <span class="pdf-split-thumb-strip__label text-xxs text-[var(--color-text-secondary)]">
          {{ $t('PdfSplit.pageLabel', { page: pageIdx + 1 }) }}
        </span>
      </component>
    </div>
  </div>
</template>

<script setup lang="ts">
import type { PdfThumbnail } from '@/types/pdf'

type SplitMode = 'range' | 'fixed' | 'single'

interface PdfSplitThumbnailStripProps {
  /** Rendered page previews in document order */
  thumbnails: PdfThumbnail[]
  /** Current split mode (single mode enables click selection) */
  splitMode: SplitMode
  /** Segment index per page for preview coloring (-1 = none) */
  segmentByPageIndex: number[]
  /** Selected page index in single mode */
  selectedPageIndex: number | null
}

const props = defineProps<PdfSplitThumbnailStripProps>()

const emit = defineEmits<{
  selectPage: [pageIndex: number]
}>()

function itemClasses(pageIdx: number): string[] {
  const seg = props.segmentByPageIndex[pageIdx] ?? -1
  const classes: string[] = []
  if (props.splitMode === 'single' && props.selectedPageIndex === pageIdx) {
    classes.push('pdf-split-thumb-strip__item--selected')
  }
  if (seg >= 0) {
    classes.push(`pdf-split-thumb-strip__item--seg-${String(seg % 6)}`)
  } else {
    classes.push('pdf-split-thumb-strip__item--muted')
  }
  return classes
}

function handleClick(pageIdx: number): void {
  emit('selectPage', pageIdx)
}
</script>

<style scoped>
.pdf-split-thumb-strip__item {
  transition:
    border-color 0.15s ease,
    box-shadow 0.15s ease;
}

.pdf-split-thumb-strip__item--muted {
  border-color: var(--color-border);
}

.pdf-split-thumb-strip__item--selected {
  border-color: var(--color-primary);
  box-shadow: 0 0 0 2px var(--color-primary);
}

.pdf-split-thumb-strip__item--seg-0 {
  border-color: var(--color-primary);
}
.pdf-split-thumb-strip__item--seg-1 {
  border-color: var(--color-success);
}
.pdf-split-thumb-strip__item--seg-2 {
  border-color: var(--color-warning);
}
.pdf-split-thumb-strip__item--seg-3 {
  border-color: var(--color-danger);
}
.pdf-split-thumb-strip__item--seg-4 {
  border-color: var(--color-primary-hover);
}
.pdf-split-thumb-strip__item--seg-5 {
  border-color: var(--color-text-secondary);
}

.pdf-split-thumb-strip__item:focus-visible {
  outline: 2px solid var(--color-primary);
  outline-offset: 2px;
}
</style>
