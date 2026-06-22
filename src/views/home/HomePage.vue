<script setup lang="ts">
import { useRouter } from 'vue-router'

const router = useRouter()

interface ToolItem {
  /** i18n key for tool name */
  nameKey: string
  /** i18n key for tool description */
  descKey: string
  /** Route name */
  route: string
  /** Icon identifier */
  icon: string
}

interface ToolGroup {
  /** i18n key for group title */
  titleKey: string
  /** Tools in this group */
  tools: ToolItem[]
}

const toolGroups: ToolGroup[] = [
  {
    titleKey: 'HomePage.imageTools',
    tools: [
      {
        nameKey: 'ToolCard.imageConverter',
        descKey: 'ToolCard.imageConverterDesc',
        route: 'image-converter',
        icon: '🔄',
      },
      {
        nameKey: 'ToolCard.imageCompressor',
        descKey: 'ToolCard.imageCompressorDesc',
        route: 'image-compressor',
        icon: '📦',
      },
      {
        nameKey: 'ToolCard.imageResizer',
        descKey: 'ToolCard.imageResizerDesc',
        route: 'image-resizer',
        icon: '📐',
      },
      {
        nameKey: 'ToolCard.imageExif',
        descKey: 'ToolCard.imageExifDesc',
        route: 'image-exif',
        icon: '🏷️',
      },
      {
        nameKey: 'ToolCard.imageWatermark',
        descKey: 'ToolCard.imageWatermarkDesc',
        route: 'image-watermark',
        icon: '💧',
      },
      {
        nameKey: 'ToolCard.imageLab',
        descKey: 'ToolCard.imageLabDesc',
        route: 'image-lab-home',
        icon: '🧪',
      },
    ],
  },
  {
    titleKey: 'HomePage.pdfTools',
    tools: [
      {
        nameKey: 'ToolCard.pdfMerge',
        descKey: 'ToolCard.pdfMergeDesc',
        route: 'pdf-merge',
        icon: '📎',
      },
      {
        nameKey: 'ToolCard.pdfSplit',
        descKey: 'ToolCard.pdfSplitDesc',
        route: 'pdf-split',
        icon: '✂️',
      },
      {
        nameKey: 'ToolCard.pdfCompress',
        descKey: 'ToolCard.pdfCompressDesc',
        route: 'pdf-compress',
        icon: '🗜️',
      },
      {
        nameKey: 'ToolCard.pdfPages',
        descKey: 'ToolCard.pdfPagesDesc',
        route: 'pdf-pages',
        icon: '📄',
      },
      {
        nameKey: 'ToolCard.pdfExtractText',
        descKey: 'ToolCard.pdfExtractTextDesc',
        route: 'pdf-extract-text',
        icon: '📝',
      },
      {
        nameKey: 'ToolCard.pdfOcr',
        descKey: 'ToolCard.pdfOcrDesc',
        route: 'pdf-ocr',
        icon: '🔍',
      },
      {
        nameKey: 'ToolCard.pdfToImage',
        descKey: 'ToolCard.pdfToImageDesc',
        route: 'pdf-to-image',
        icon: '🖼️',
      },
      {
        nameKey: 'ToolCard.pdfEncrypt',
        descKey: 'ToolCard.pdfEncryptDesc',
        route: 'pdf-encrypt',
        icon: '🔒',
      },
    ],
  },
  {
    titleKey: 'HomePage.surveillanceDemo',
    tools: [
      {
        nameKey: 'ToolCard.surveillanceDemo',
        descKey: 'ToolCard.surveillanceDemoDesc',
        route: 'surveillance',
        icon: '📹',
      },
    ],
  },
]

function handleCardClick(route: string) {
  void router.push({ name: route })
}
</script>

<template>
  <div class="home-page mx-auto max-w-[1200px] px-6 py-8">
    <header class="home-page__header mb-12 text-center">
      <h1 class="home-page__title mb-2 text-3xl font-bold">
        {{ $t('HomePage.title') }}
      </h1>
      <p class="home-page__subtitle m-0 text-lg text-[var(--color-text-secondary)]">
        {{ $t('HomePage.subtitle') }}
      </p>
    </header>

    <section
      v-for="group in toolGroups"
      :key="group.titleKey"
      class="home-page__section mb-10"
    >
      <h2
        class="home-page__section-title mb-4 border-b-2 border-[var(--color-border)] pb-2 text-xl font-semibold"
      >
        {{ $t(group.titleKey) }}
      </h2>
      <div
        class="home-page__grid grid grid-cols-[repeat(auto-fill,minmax(220px,1fr))] gap-4"
      >
        <button
          v-for="tool in group.tools"
          :key="tool.route"
          type="button"
          class="tool-card w-full cursor-pointer text-left transition-transform duration-200"
          @click="handleCardClick(tool.route)"
        >
          <span class="tool-card__icon mb-3 block text-3xl">{{ tool.icon }}</span>
          <h3 class="tool-card__name mb-1 text-base font-semibold">
            {{ $t(tool.nameKey) }}
          </h3>
          <p class="tool-card__desc m-0 text-[0.8125rem] leading-snug text-[var(--color-text-secondary)]">
            {{ $t(tool.descKey) }}
          </p>
        </button>
      </div>
    </section>
  </div>
</template>

<style scoped>
.tool-card {
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  background: var(--color-card-bg);
  border: 1px solid var(--color-border);
  border-radius: var(--radius-lg);
  padding: 1.25rem;
  transition-property: box-shadow, transform;
}

.tool-card:hover {
  box-shadow: var(--shadow-card-hover);
  transform: translateY(-2px);
}

.tool-card__name {
  margin: 0;
}
</style>
