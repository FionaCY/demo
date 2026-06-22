import { describe, expect, it } from 'vitest'
import { refinePortraitMask, softThresholdMask } from './maskRefine'

function mask(values: number[]): Float32Array {
  return new Float32Array(values)
}

describe('maskRefine', () => {
  it('applies a soft threshold instead of turning every edge into a hard cut', () => {
    const result = softThresholdMask(mask([0.1, 0.3, 0.5, 0.7, 0.9]), {
      low: 0.3,
      high: 0.7,
    })

    expect(Array.from(result)).toEqual([0, 0, 0.5, 1, 1])
  })

  it('removes tiny foreground islands that are smaller than the configured area', () => {
    const refined = refinePortraitMask({
      data: mask([
        0, 0, 0, 0, 0,
        0, 1, 1, 1, 0,
        0, 1, 1, 1, 0,
        0, 0, 0, 0, 0,
        1, 0, 0, 0, 0,
      ]),
      width: 5,
      height: 5,
      minForegroundArea: 2,
      minHoleArea: 1,
      featherRadius: 0,
    })

    expect(refined[20]).toBe(0)
    expect(refined[6]).toBe(1)
  })

  it('fills tiny background holes inside the portrait mask', () => {
    const refined = refinePortraitMask({
      data: mask([
        1, 1, 1,
        1, 0, 1,
        1, 1, 1,
      ]),
      width: 3,
      height: 3,
      minForegroundArea: 1,
      minHoleArea: 2,
      featherRadius: 0,
    })

    expect(refined[4]).toBe(1)
  })

  it('does not mutate the original confidence mask', () => {
    const source = mask([0, 1, 0, 1])
    refinePortraitMask({
      data: source,
      width: 2,
      height: 2,
      minForegroundArea: 1,
      minHoleArea: 1,
      featherRadius: 0,
    })

    expect(Array.from(source)).toEqual([0, 1, 0, 1])
  })
})
