interface WasmFeatures {
  isWasmSupported: boolean
  isSimdSupported: boolean
  isThreadsSupported: boolean
  isOffscreenCanvasSupported: boolean
  isBrowserCompatible: boolean
}

async function checkSimdSupport(): Promise<boolean> {
  try {
    const simdTest = new Uint8Array([
      0, 97, 115, 109, 1, 0, 0, 0, 1, 5, 1, 96, 0, 1, 123, 3, 2, 1, 0,
      10, 10, 1, 8, 0, 65, 0, 253, 15, 253, 98, 11,
    ])
    return WebAssembly.validate(simdTest)
  } catch {
    return false
  }
}

async function checkThreadsSupport(): Promise<boolean> {
  try {
    return typeof SharedArrayBuffer !== 'undefined'
  } catch {
    return false
  }
}

export async function detectWasmFeatures(): Promise<WasmFeatures> {
  const isWasmSupported = typeof WebAssembly !== 'undefined'
  const isSimdSupported = isWasmSupported ? await checkSimdSupport() : false
  const isThreadsSupported = await checkThreadsSupport()
  const isOffscreenCanvasSupported = typeof OffscreenCanvas !== 'undefined'
  const isBrowserCompatible = isWasmSupported

  return {
    isWasmSupported,
    isSimdSupported,
    isThreadsSupported,
    isOffscreenCanvasSupported,
    isBrowserCompatible,
  }
}
