import { ref, computed, shallowRef } from 'vue'
import type { FileProcessingResult, ProcessingStatus } from '@/types/toolkit'
import { ToolkitError } from '@/utils/toolkitError'

type ProcessFn<T> = (file: File, index: number) => Promise<T>

export function useBatchProcessing<T = Blob>() {
  const results = shallowRef<FileProcessingResult<T>[]>([])
  const currentIndex = ref(0)
  const totalCount = ref(0)
  const status = ref<ProcessingStatus>('idle')
  const isProcessing = computed(() => status.value === 'processing')
  const isDone = computed(() => status.value === 'done')

  const successCount = computed(() =>
    results.value.filter((r) => r.status === 'done').length
  )

  const errorCount = computed(() =>
    results.value.filter((r) => r.status === 'error').length
  )

  async function processFiles(files: File[], processFn: ProcessFn<T>): Promise<void> {
    status.value = 'processing'
    totalCount.value = files.length
    currentIndex.value = 0
    results.value = files.map((file) => ({
      fileName: file.name,
      status: 'idle' as ProcessingStatus,
      inputSize: file.size,
    }))

    for (let index = 0; index < files.length; index++) {
      currentIndex.value = index
      const file = files[index]
      if (!file) continue
      const startTime = performance.now()

      results.value = [...results.value]
      const current = results.value[index]
      if (current) current.status = 'processing'

      try {
        const result = await processFn(file, index)
        if (current) {
          current.status = 'done'
          current.result = result
          current.processingTimeMs = Math.round(performance.now() - startTime)
        }
      } catch (error) {
        console.error(`Failed to process file: ${file.name}`, error)
        if (current) {
          current.status = 'error'
          current.error = error instanceof ToolkitError
            ? error.toDetail()
            : {
                code: 'PROCESSING_FAILED',
                message: error instanceof Error ? error.message : 'Unknown error',
                fileName: file.name,
                originalError: error,
              }
          current.processingTimeMs = Math.round(performance.now() - startTime)
        }
      }

      results.value = [...results.value]
    }

    status.value = 'done'
  }

  function reset(): void {
    results.value = []
    currentIndex.value = 0
    totalCount.value = 0
    status.value = 'idle'
  }

  return {
    results,
    currentIndex,
    totalCount,
    status,
    isProcessing,
    isDone,
    successCount,
    errorCount,
    processFiles,
    reset,
  }
}
