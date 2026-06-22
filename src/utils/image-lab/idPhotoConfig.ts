import type {
  IdPhotoBackgroundId,
  IdPhotoBackgroundOption,
  IdPhotoSpec,
  IdPhotoSpecId,
  ImageLabCategory,
} from '@/types/imageLab'

export const ID_PHOTO_SPECS: IdPhotoSpec[] = [
  {
    id: 'one-inch',
    label: '一寸',
    width: 295,
    height: 413,
    description: '常见报名照、资料照规格，输出 295 x 413 像素。',
  },
  {
    id: 'two-inch',
    label: '二寸',
    width: 413,
    height: 579,
    description: '常见证件照和材料照规格，输出 413 x 579 像素。',
  },
]

export const ID_PHOTO_BACKGROUND_OPTIONS: IdPhotoBackgroundOption[] = [
  {
    id: 'original',
    label: '原图',
    color: null,
    description: '保留原始背景，只做裁切和导出。',
  },
  {
    id: 'white',
    label: '白底',
    color: '#ffffff',
    description: '常用于简历、考试、报名材料。',
  },
  {
    id: 'red',
    label: '红底',
    color: '#d9001b',
    description: '常用于部分国内证件照场景。',
  },
  {
    id: 'blue',
    label: '蓝底',
    color: '#2f6fe4',
    description: '常用于通用证件照和资料提交。',
  },
]

export const IMAGE_LAB_CATEGORIES: ImageLabCategory[] = [
  {
    id: 'id-photo',
    title: '证件照',
    description: '一键裁切一寸、二寸，切换白底、红底、蓝底。',
    status: 'ready',
    routeName: 'image-lab-id-photo',
    technology: 'MediaPipe/WASM 人像分割 + Canvas 高清合成',
  },
  {
    id: 'beauty',
    title: '相机美颜',
    description: '人脸关键点、磨皮、美白、亮眼和局部增强。',
    status: 'planned',
    technology: 'WASM 人脸模型 + WebGPU 局部渲染',
  },
  {
    id: 'watermark',
    title: '水印工具',
    description: '文字水印、图片水印、平铺水印和自有图片修复。',
    status: 'planned',
    technology: 'Canvas 图层合成 + WASM 区域修复',
  },
  {
    id: 'filters',
    title: '滤镜调色',
    description: 'LUT、曲线、HSL、曝光、颗粒和暗角。',
    status: 'planned',
    technology: 'WebGPU shader 管线 + WebGL/Canvas fallback',
  },
]

export function getIdPhotoSpec(specId: IdPhotoSpecId): IdPhotoSpec {
  const spec = ID_PHOTO_SPECS.find((item) => item.id === specId)
  if (!spec) {
    throw new Error(`Unsupported ID photo spec: ${specId}`)
  }
  return spec
}

export function getIdPhotoBackgroundColor(backgroundId: IdPhotoBackgroundId): string | null {
  const option = ID_PHOTO_BACKGROUND_OPTIONS.find((item) => item.id === backgroundId)
  if (!option) {
    throw new Error(`Unsupported ID photo background: ${backgroundId}`)
  }
  return option.color
}
