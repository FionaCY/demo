import { describe, expect, it } from 'vitest'
import {
  ID_PHOTO_BACKGROUND_OPTIONS,
  ID_PHOTO_SPECS,
  IMAGE_LAB_CATEGORIES,
  getIdPhotoBackgroundColor,
  getIdPhotoSpec,
} from './idPhotoConfig'

describe('idPhotoConfig', () => {
  it('defines one-inch and two-inch ID photo specs with exact pixel output sizes', () => {
    expect(getIdPhotoSpec('one-inch')).toMatchObject({
      id: 'one-inch',
      width: 295,
      height: 413,
      label: '一寸',
    })
    expect(getIdPhotoSpec('two-inch')).toMatchObject({
      id: 'two-inch',
      width: 413,
      height: 579,
      label: '二寸',
    })
    expect(ID_PHOTO_SPECS).toHaveLength(2)
  })

  it('exposes the three required solid background colors and original mode', () => {
    expect(getIdPhotoBackgroundColor('white')).toBe('#ffffff')
    expect(getIdPhotoBackgroundColor('red')).toBe('#d9001b')
    expect(getIdPhotoBackgroundColor('blue')).toBe('#2f6fe4')
    expect(getIdPhotoBackgroundColor('original')).toBeNull()
    expect(ID_PHOTO_BACKGROUND_OPTIONS.map((item) => item.id)).toEqual([
      'original',
      'white',
      'red',
      'blue',
    ])
  })

  it('marks only ID photo as available in phase one categories', () => {
    expect(IMAGE_LAB_CATEGORIES).toHaveLength(4)
    expect(IMAGE_LAB_CATEGORIES.map((item) => item.id)).toEqual([
      'id-photo',
      'beauty',
      'watermark',
      'filters',
    ])
    expect(IMAGE_LAB_CATEGORIES.find((item) => item.id === 'id-photo')?.status).toBe('ready')
    expect(IMAGE_LAB_CATEGORIES.filter((item) => item.status === 'planned')).toHaveLength(3)
  })
})
