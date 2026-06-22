import { describe, expect, it } from 'vitest'
import {
  calculateCoverCrop,
  createIdPhotoOutputName,
  fitInside,
} from './idPhotoProcessor'

describe('idPhotoProcessor pure helpers', () => {
  it('creates stable ID photo export names without duplicating the original extension', () => {
    expect(createIdPhotoOutputName('portrait.jpg', 'one-inch', 'white')).toBe('portrait-one-inch-white.jpg')
    expect(createIdPhotoOutputName('my.photo.png', 'two-inch', 'blue')).toBe('my.photo-two-inch-blue.jpg')
    expect(createIdPhotoOutputName('no-extension', 'one-inch', 'red')).toBe('no-extension-one-inch-red.jpg')
  })

  it('fits a source rectangle into a max edge without upscaling', () => {
    expect(fitInside(4000, 2000, 1000)).toEqual({ width: 1000, height: 500 })
    expect(fitInside(400, 200, 1000)).toEqual({ width: 400, height: 200 })
  })

  it('calculates centered cover crop rectangles for target aspect ratios', () => {
    expect(calculateCoverCrop(4000, 3000, 295, 413)).toEqual({
      sx: 929,
      sy: 0,
      sw: 2143,
      sh: 3000,
    })
    expect(calculateCoverCrop(2000, 3000, 413, 579)).toEqual({
      sx: 0,
      sy: 98,
      sw: 2000,
      sh: 2804,
    })
  })
})
