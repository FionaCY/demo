export type ToolkitErrorCode =
  | 'FILE_FORMAT_UNSUPPORTED'
  | 'FILE_CORRUPTED'
  | 'MEMORY_LIMIT_EXCEEDED'
  | 'WASM_LOAD_FAILED'
  | 'BROWSER_INCOMPATIBLE'
  | 'PROCESSING_FAILED'
  | 'UNKNOWN_ERROR'

export interface ToolkitErrorDetail {
  code: ToolkitErrorCode
  message: string
  fileName?: string
  originalError?: unknown
}

export type ProcessingStatus = 'idle' | 'processing' | 'done' | 'error'

export interface FileProcessingResult<T = unknown> {
  fileName: string
  status: ProcessingStatus
  result?: T
  error?: ToolkitErrorDetail
  inputSize: number
  outputSize?: number
  processingTimeMs?: number
}

export interface BatchProcessingState<T = unknown> {
  results: FileProcessingResult<T>[]
  currentIndex: number
  totalCount: number
  status: ProcessingStatus
}
