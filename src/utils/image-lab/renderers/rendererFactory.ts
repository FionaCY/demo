export type RenderBackend = 'webgpu' | 'webgl' | 'canvas2d'
export type RendererSelection = RenderBackend | 'unavailable'

export interface RendererSupport {
  webgpu: boolean
  webgl: boolean
  canvas2d: boolean
}

interface WebGpuNavigator extends Navigator {
  gpu?: {
    requestAdapter: () => Promise<{
      requestDevice: () => Promise<{ destroy: () => void }>
    } | null>
  }
}

export function normalizeRendererSupport(
  support: Partial<RendererSupport>,
): RendererSupport {
  return {
    webgpu: support.webgpu ?? false,
    webgl: support.webgl ?? false,
    canvas2d: support.canvas2d ?? false,
  }
}

export function chooseRendererBackend(support: RendererSupport): RendererSelection {
  if (support.webgpu) {
    return 'webgpu'
  }
  if (support.webgl) {
    return 'webgl'
  }
  if (support.canvas2d) {
    return 'canvas2d'
  }
  return 'unavailable'
}

async function detectWebGpu(): Promise<boolean> {
  const webGpuNavigator = navigator as WebGpuNavigator
  if (!webGpuNavigator.gpu) {
    return false
  }

  try {
    const adapter = await webGpuNavigator.gpu.requestAdapter()
    if (!adapter) {
      return false
    }
    const device = await adapter.requestDevice()
    device.destroy()
    return true
  } catch {
    return false
  }
}

function detectWebGl(): boolean {
  const canvas = document.createElement('canvas')
  const context = canvas.getContext('webgl2') ?? canvas.getContext('webgl')
  return context !== null
}

function detectCanvas2d(): boolean {
  const canvas = document.createElement('canvas')
  return canvas.getContext('2d') !== null
}

export async function detectRendererSupport(): Promise<RendererSupport> {
  if (typeof document === 'undefined' || typeof navigator === 'undefined') {
    return normalizeRendererSupport({})
  }

  return {
    webgpu: await detectWebGpu(),
    webgl: detectWebGl(),
    canvas2d: detectCanvas2d(),
  }
}

export async function selectBestRendererBackend(): Promise<RendererSelection> {
  return chooseRendererBackend(await detectRendererSupport())
}
