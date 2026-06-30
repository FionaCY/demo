import { describe, expect, it } from 'vitest'
import {
  centerCropRect,
  clampCropRect,
  createMaxCropRect,
  moveCropRect,
  resizeCropRect,
  scaleRect,
} from './imageCropGeometry'

describe('imageCropGeometry', () => {
  it('creates a centered crop rectangle with requested size inside image bounds', () => {
    expect(centerCropRect(1000, 800, 400, 200)).toEqual({
      x: 300,
      y: 300,
      width: 400,
      height: 200,
    })
  })

  it('clamps crop rectangles to image bounds', () => {
    expect(clampCropRect({ x: 900, y: -20, width: 250, height: 300 }, 1000, 800)).toEqual({
      x: 750,
      y: 0,
      width: 250,
      height: 300,
    })
  })

  it('creates the largest centered rectangle for a fixed aspect ratio', () => {
    expect(createMaxCropRect(1600, 900, 1)).toEqual({
      x: 350,
      y: 0,
      width: 900,
      height: 900,
    })
  })

  it('moves crop rectangles without leaving image bounds', () => {
    expect(moveCropRect({ x: 100, y: 100, width: 300, height: 200 }, 900, -200, 1000, 800)).toEqual({
      x: 700,
      y: 0,
      width: 300,
      height: 200,
    })
  })

  it('resizes from the bottom-right handle without leaving image bounds', () => {
    expect(
      resizeCropRect(
        { x: 100, y: 100, width: 300, height: 200 },
        'se',
        900,
        700,
        1000,
        800,
        null,
      ),
    ).toEqual({
      x: 100,
      y: 100,
      width: 900,
      height: 700,
    })
  })

  it('preserves a fixed ratio while resizing from a corner', () => {
    expect(
      resizeCropRect(
        { x: 100, y: 100, width: 300, height: 200 },
        'se',
        520,
        520,
        1000,
        800,
        1,
      ),
    ).toEqual({
      x: 100,
      y: 100,
      width: 520,
      height: 520,
    })
  })

  it('scales a rectangle between original and displayed image space', () => {
    expect(scaleRect({ x: 200, y: 100, width: 400, height: 300 }, 0.5)).toEqual({
      x: 100,
      y: 50,
      width: 200,
      height: 150,
    })
  })
})
