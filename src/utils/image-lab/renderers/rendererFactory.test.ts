import { describe, expect, it } from 'vitest'
import {
  chooseRendererBackend,
  normalizeRendererSupport,
} from './rendererFactory'

describe('rendererFactory', () => {
  it('prefers WebGPU, then WebGL, then Canvas2D', () => {
    expect(chooseRendererBackend({ webgpu: true, webgl: true, canvas2d: true })).toBe('webgpu')
    expect(chooseRendererBackend({ webgpu: false, webgl: true, canvas2d: true })).toBe('webgl')
    expect(chooseRendererBackend({ webgpu: false, webgl: false, canvas2d: true })).toBe('canvas2d')
  })

  it('returns unavailable when no renderer backend is supported', () => {
    expect(chooseRendererBackend({ webgpu: false, webgl: false, canvas2d: false })).toBe('unavailable')
  })

  it('normalizes partial support probes to explicit booleans', () => {
    expect(normalizeRendererSupport({ webgpu: true })).toEqual({
      webgpu: true,
      webgl: false,
      canvas2d: false,
    })
  })
})
