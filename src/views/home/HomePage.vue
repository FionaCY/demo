<script setup lang="ts">
import { useRouter } from 'vue-router'

const router = useRouter()

interface ToolItem {
  /** Tool name */
  name: string
  /** Tool description */
  desc: string
  /** Route name */
  route: string
  /** Icon identifier */
  icon: string
}

interface ToolGroup {
  /** Group title */
  title: string
  /** Tools in this group */
  tools: ToolItem[]
}

const toolGroups: ToolGroup[] = [
  {
    title: '图片处理',
    tools: [
      {
        name: '图片格式转换',
        desc: 'HEIC/RAW/WebP/AVIF 等格式互转',
        route: 'image-converter',
        icon: '🔄',
      },
      {
        name: '图片批量压缩',
        desc: '质量滑块控制，实时预览压缩效果',
        route: 'image-compressor',
        icon: '📦',
      },
      {
        name: '图片缩放裁剪',
        desc: '按尺寸/比例缩放，自由或固定比例裁剪',
        route: 'image-resizer',
        icon: '📐',
      },
      {
        name: 'EXIF 信息编辑',
        desc: '查看、编辑、清除照片元数据',
        route: 'image-exif',
        icon: '🏷️',
      },
      {
        name: '图片水印',
        desc: '文字/图片水印，九宫格或满屏平铺',
        route: 'image-watermark',
        icon: '💧',
      },
      {
        name: '图片处理中心',
        desc: 'AI 证件照、美颜、水印、滤镜调色的专业入口',
        route: 'image-lab-home',
        icon: '🧪',
      },
    ],
  },
  {
    title: 'PDF 工具',
    tools: [
      {
        name: 'PDF 合并',
        desc: '多个 PDF 合并为一个，支持页面选取',
        route: 'pdf-merge',
        icon: '📎',
      },
      {
        name: 'PDF 拆分',
        desc: '按范围或固定页数拆分 PDF',
        route: 'pdf-split',
        icon: '✂️',
      },
      {
        name: 'PDF 压缩',
        desc: '三档压缩，显著减小文件体积',
        route: 'pdf-compress',
        icon: '🗜️',
      },
      {
        name: 'PDF 页面操作',
        desc: '删除、排序、旋转页面',
        route: 'pdf-pages',
        icon: '📄',
      },
      {
        name: 'PDF 文字提取',
        desc: '提取 PDF 中的文字内容',
        route: 'pdf-extract-text',
        icon: '📝',
      },
      {
        name: 'PDF OCR 识别',
        desc: '扫描件文字识别，支持中英文',
        route: 'pdf-ocr',
        icon: '🔍',
      },
      {
        name: 'PDF 转图片',
        desc: '将 PDF 页面导出为 JPG/PNG',
        route: 'pdf-to-image',
        icon: '🖼️',
      },
      {
        name: 'PDF 加密',
        desc: '设置密码保护和权限控制',
        route: 'pdf-encrypt',
        icon: '🔒',
      },
    ],
  },
  {
    title: '监控区域检测',
    tools: [
      {
        name: '监控区域检测',
        desc: '多边形框选、拖拽编辑、云台联动、运动检测',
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
        WASM NAS 工具集
      </h1>
      <p class="home-page__subtitle m-0 text-lg text-[var(--color-text-secondary)]">
        高性能浏览器端工具，数据不离开本地
      </p>
    </header>

    <section
      v-for="group in toolGroups"
      :key="group.title"
      class="home-page__section mb-10"
    >
      <h2
        class="home-page__section-title mb-4 border-b-2 border-[var(--color-border)] pb-2 text-xl font-semibold"
      >
        {{ group.title }}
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
            {{ tool.name }}
          </h3>
          <p class="tool-card__desc m-0 text-[0.8125rem] leading-snug text-[var(--color-text-secondary)]">
            {{ tool.desc }}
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
