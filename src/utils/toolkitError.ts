import type { ToolkitErrorCode, ToolkitErrorDetail } from '@/types/toolkit'

export class ToolkitError extends Error {
  readonly code: ToolkitErrorCode
  readonly fileName?: string
  readonly originalError?: unknown

  constructor(detail: ToolkitErrorDetail) {
    super(detail.message)
    this.name = 'ToolkitError'
    this.code = detail.code
    this.fileName = detail.fileName
    this.originalError = detail.originalError
  }

  toDetail(): ToolkitErrorDetail {
    return {
      code: this.code,
      message: this.message,
      fileName: this.fileName,
      originalError: this.originalError,
    }
  }
}

export function createFileFormatError(fileName: string, format: string): ToolkitError {
  return new ToolkitError({
    code: 'FILE_FORMAT_UNSUPPORTED',
    message: `Unsupported file format: ${format}`,
    fileName,
  })
}

export function createFileCorruptedError(fileName: string, originalError?: unknown): ToolkitError {
  return new ToolkitError({
    code: 'FILE_CORRUPTED',
    message: `File is corrupted or cannot be parsed: ${fileName}`,
    fileName,
    originalError,
  })
}

export function createMemoryLimitError(): ToolkitError {
  return new ToolkitError({
    code: 'MEMORY_LIMIT_EXCEEDED',
    message: 'Browser memory limit exceeded. Try processing fewer or smaller files.',
  })
}

export function createWasmLoadError(moduleName: string, originalError?: unknown): ToolkitError {
  return new ToolkitError({
    code: 'WASM_LOAD_FAILED',
    message: `Failed to load WASM module: ${moduleName}`,
    originalError,
  })
}
