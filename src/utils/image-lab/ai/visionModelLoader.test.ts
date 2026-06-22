import { describe, expect, it } from 'vitest'
import {
  IMAGE_LAB_MODEL_MANIFEST,
  getModelAssetUrl,
} from './visionModelLoader'

describe('visionModelLoader', () => {
  it('defines versioned model manifest entries for segmentation and face landmarks', () => {
    expect(IMAGE_LAB_MODEL_MANIFEST.portraitSegmenter.kind).toBe('image-segmenter')
    expect(IMAGE_LAB_MODEL_MANIFEST.faceLandmarker.kind).toBe('face-landmarker')
    expect(IMAGE_LAB_MODEL_MANIFEST.portraitSegmenter.version).toMatch(/^\d+\.\d+\.\d+$/)
    expect(IMAGE_LAB_MODEL_MANIFEST.faceLandmarker.version).toMatch(/^\d+\.\d+\.\d+$/)
  })

  it('builds model asset urls under the public models directory', () => {
    expect(getModelAssetUrl(IMAGE_LAB_MODEL_MANIFEST.portraitSegmenter)).toBe(
      '/models/image-lab/selfie-segmenter-v1.task',
    )
    expect(getModelAssetUrl(IMAGE_LAB_MODEL_MANIFEST.faceLandmarker)).toBe(
      '/models/image-lab/face-landmarker-v1.task',
    )
  })
})
