import { createMemoryHistory, createRouter, createWebHistory } from 'vue-router'
import type { RouteRecordRaw } from 'vue-router'

export const routes: RouteRecordRaw[] = [
  {
    path: '/',
    name: 'home',
    component: () => import('@/views/home/HomePage.vue'),
  },
  {
    path: '/image',
    name: 'image',
    redirect: { name: 'image-converter' },
    component: () => import('@/views/layout/ParentRouterView.vue'),
    children: [
      {
        path: 'converter',
        name: 'image-converter',
        component: () => import('@/views/image/ImageConverter.vue'),
      },
      {
        path: 'compressor',
        name: 'image-compressor',
        component: () => import('@/views/image/ImageCompressor.vue'),
      },
      {
        path: 'resizer',
        name: 'image-resizer',
        component: () => import('@/views/image/ImageResizer.vue'),
      },
      {
        path: 'exif',
        name: 'image-exif',
        component: () => import('@/views/image/ImageExif.vue'),
      },
      {
        path: 'watermark',
        name: 'image-watermark',
        component: () => import('@/views/image/ImageWatermark.vue'),
      },
      {
        path: 'photo-studio',
        name: 'photo-studio',
        component: () => import('@/views/image/PhotoStudio.vue'),
      },
    ],
  },
  {
    path: '/image-lab',
    name: 'image-lab',
    component: () => import('@/views/layout/ParentRouterView.vue'),
    children: [
      {
        path: '',
        name: 'image-lab-home',
        component: () => import('@/views/image-lab/ImageLabHome.vue'),
      },
      {
        path: 'id-photo',
        name: 'image-lab-id-photo',
        component: () => import('@/views/image-lab/id-photo/IdPhotoTool.vue'),
      },
    ],
  },
  {
    path: '/pdf',
    name: 'pdf',
    redirect: { name: 'pdf-merge' },
    component: () => import('@/views/layout/ParentRouterView.vue'),
    children: [
      {
        path: 'merge',
        name: 'pdf-merge',
        component: () => import('@/views/pdf/PdfMerge.vue'),
      },
      {
        path: 'split',
        name: 'pdf-split',
        component: () => import('@/views/pdf/PdfSplit.vue'),
      },
      {
        path: 'compress',
        name: 'pdf-compress',
        component: () => import('@/views/pdf/PdfCompress.vue'),
      },
      {
        path: 'pages',
        name: 'pdf-pages',
        component: () => import('@/views/pdf/PdfPages.vue'),
      },
      {
        path: 'extract-text',
        name: 'pdf-extract-text',
        component: () => import('@/views/pdf/PdfExtractText.vue'),
      },
      {
        path: 'ocr',
        name: 'pdf-ocr',
        component: () => import('@/views/pdf/PdfOcr.vue'),
      },
      {
        path: 'to-image',
        name: 'pdf-to-image',
        component: () => import('@/views/pdf/PdfToImage.vue'),
      },
      {
        path: 'encrypt',
        name: 'pdf-encrypt',
        component: () => import('@/views/pdf/PdfEncrypt.vue'),
      },
    ],
  },
  {
    path: '/surveillance',
    name: 'surveillance',
    component: () => import('@/views/surveillance/SurveillanceDashboard.vue'),
  },
]

export const router = createRouter({
  history: typeof window === 'undefined' ? createMemoryHistory() : createWebHistory(),
  routes,
})
