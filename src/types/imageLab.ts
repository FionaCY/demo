export type ImageLabCategoryId = 'id-photo' | 'beauty' | 'watermark' | 'filters'

export type ImageLabCategoryStatus = 'ready' | 'planned'

export type IdPhotoSpecId = 'one-inch' | 'two-inch'

export type IdPhotoBackgroundId = 'original' | 'white' | 'red' | 'blue'

export interface ImageLabCategory {
  id: ImageLabCategoryId
  title: string
  description: string
  status: ImageLabCategoryStatus
  routeName?: string
  technology: string
}

export interface IdPhotoSpec {
  id: IdPhotoSpecId
  label: string
  width: number
  height: number
  description: string
}

export interface IdPhotoBackgroundOption {
  id: IdPhotoBackgroundId
  label: string
  color: string | null
  description: string
}

export interface Size {
  width: number
  height: number
}

export interface CoverCropRect {
  sx: number
  sy: number
  sw: number
  sh: number
}

export interface ThumbnailResult extends Size {
  url: string
  blob: Blob
}

export interface ProcessingMetric {
  label: string
  value: string
}
