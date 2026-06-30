<script setup lang="ts">
import { ref, watch } from 'vue'
import piexif from 'piexifjs'
import type { PiexifDict } from 'piexifjs'
import { ToolLayout } from '@/components/tool-layout'
import { FileUploader } from '@/components/file-uploader'
import { useFileDownload } from '@/hooks/useFileDownload'
import {
  dataUrlToBlob,
  readFileAsDataUrl,
  flattenExif,
  parseGpsText,
  parseGpsCoords,
  type ExifRow,
} from '@/utils/exifTools'

const { downloadBlob, downloadAsZip } = useFileDownload()

const EXIF_ZIP_NAME = 'exif-cleared.zip'

const selectedFiles = ref<File[]>([])
const exifRows = ref<ExifRow[]>([])
const gpsText = ref('')
const isLoadingExif = ref(false)
const loadError = ref('')

async function loadExifForFirstFile(): Promise<void> {
  const file = selectedFiles.value[0]
  if (!file) {
    exifRows.value = []
    gpsText.value = ''
    return
  }
  isLoadingExif.value = true
  loadError.value = ''
  try {
    const dataUrl = await readFileAsDataUrl(file)
    const exifObj = piexif.load(dataUrl)
    exifRows.value = flattenExif(exifObj)
    gpsText.value = parseGpsText(exifObj)
    if (exifRows.value.length === 0) {
      loadError.value = '未检测到 EXIF 信息'
    }
  } catch (error) {
    console.error('Failed to read EXIF', error)
    loadError.value = error instanceof Error ? error.message : '出错了'
    exifRows.value = []
    gpsText.value = ''
  } finally {
    isLoadingExif.value = false
  }
}

watch(
  selectedFiles,
  () => {
    void loadExifForFirstFile()
  },
  { deep: true },
)

function handleFilesSelected(files: File[]) {
  selectedFiles.value = files
}

function outputNameForExif(fileName: string, suffix: string): string {
  const lower = fileName.toLowerCase()
  if (lower.endsWith('.jpg') || lower.endsWith('.jpeg')) {
    return fileName.replace(/\.[^.]+$/i, `${suffix}.jpg`)
  }
  return `${fileName}${suffix}.jpg`
}

async function stripAllExifForFiles(): Promise<{ fileName: string; blob: Blob }[]> {
  const items: { fileName: string; blob: Blob }[] = []
  for (const file of selectedFiles.value) {
    try {
      const dataUrl = await readFileAsDataUrl(file)
      const cleaned = piexif.remove(dataUrl)
      items.push({
        fileName: outputNameForExif(file.name, '-exif'),
        blob: dataUrlToBlob(cleaned),
      })
    } catch (error) {
      console.error(`Failed to strip EXIF: ${file.name}`, error)
    }
  }
  return items
}

async function handleClearAll(): Promise<void> {
  if (!window.confirm('确定清除所有 EXIF 信息？此操作不可撤销。')) {
    return
  }
  if (selectedFiles.value.length === 0) {
    return
  }
  try {
    const items = await stripAllExifForFiles()
    if (items.length === 1) {
      const first = items[0]
      if (first) {
        downloadBlob(first.blob, first.fileName)
      }
    } else if (items.length > 1) {
      await downloadAsZip(items, EXIF_ZIP_NAME)
    }
    await loadExifForFirstFile()
  } catch (error) {
    console.error('Failed to clear EXIF batch', error)
  }
}

async function stripGpsForFiles(): Promise<{ fileName: string; blob: Blob }[]> {
  const items: { fileName: string; blob: Blob }[] = []
  for (const file of selectedFiles.value) {
    try {
      const dataUrl = await readFileAsDataUrl(file)
      const exifObj = piexif.load(dataUrl)
      if (exifObj.GPS) {
        delete exifObj.GPS
      }
      const exifBytes = piexif.dump(exifObj as PiexifDict)
      const newDataUrl = piexif.insert(exifBytes, dataUrl)
      items.push({
        fileName: outputNameForExif(file.name, '-no-gps'),
        blob: dataUrlToBlob(newDataUrl),
      })
    } catch (error) {
      console.error(`Failed to clear GPS: ${file.name}`, error)
    }
  }
  return items
}

async function handleClearGps(): Promise<void> {
  if (selectedFiles.value.length === 0) {
    return
  }
  try {
    const items = await stripGpsForFiles()
    if (items.length === 1) {
      const first = items[0]
      if (first) {
        downloadBlob(first.blob, first.fileName)
      }
    } else if (items.length > 1) {
      await downloadAsZip(items, EXIF_ZIP_NAME)
    }
    await loadExifForFirstFile()
  } catch (error) {
    console.error('Failed to clear GPS EXIF', error)
  }
}

function handleOpenMap(): void {
  const file = selectedFiles.value[0]
  if (!file) return
  void (async () => {
    try {
      const dataUrl = await readFileAsDataUrl(file)
      const exifObj = piexif.load(dataUrl)
      const coords = parseGpsCoords(exifObj)
      if (!coords) return
      if (!window.confirm('查看地图将跳转外部服务，会发起网络请求')) {
        return
      }
      const { lat, lng } = coords
      const url = `https://www.openstreetmap.org/?mlat=${String(lat)}&mlon=${String(lng)}#map=15/${String(lat)}/${String(lng)}`
      window.open(url, '_blank', 'noopener,noreferrer')
    } catch (error) {
      console.error('Failed to open map', error)
    }
  })()
}

function handleReset(): void {
  selectedFiles.value = []
  exifRows.value = []
  gpsText.value = ''
  loadError.value = ''
}
</script>

<template>
  <ToolLayout :title="'EXIF 信息编辑'">
    <div class="exif-tool">
      <FileUploader
        v-if="selectedFiles.length === 0"
        accept="image/jpeg"
        :max-files="50"
        @files-selected="handleFilesSelected"
      />

      <template v-else>
        <div class="exif-tool__toolbar">
          <button class="exif-tool__btn" type="button" @click="handleReset">
            {{ '重置' }}
          </button>
          <button
            class="exif-tool__btn exif-tool__btn--primary"
            type="button"
            :disabled="selectedFiles.length === 0"
            @click="handleClearAll"
          >
            {{ '清除全部 EXIF' }}
          </button>
          <button
            class="exif-tool__btn"
            type="button"
            :disabled="selectedFiles.length === 0"
            @click="handleClearGps"
          >
            {{ '仅清除 GPS' }}
          </button>
        </div>

        <p class="exif-tool__hint">
          {{ selectedFiles[0]?.name }}
          <span v-if="selectedFiles.length > 1" class="exif-tool__count">
            (+{{ selectedFiles.length - 1 }})
          </span>
        </p>

        <div v-if="isLoadingExif" class="exif-tool__status">{{ '加载中...' }}</div>
        <p v-else-if="loadError" class="exif-tool__warn">{{ loadError }}</p>

        <div v-if="gpsText" class="exif-tool__gps">
          <span class="exif-tool__gps-label">{{ 'GPS 位置' }}: {{ gpsText }}</span>
          <button class="exif-tool__btn exif-tool__btn--link" type="button" @click="handleOpenMap">
            {{ '查看地图' }}
          </button>
        </div>

        <div class="exif-tool__table-wrap">
          <table v-if="exifRows.length > 0" class="exif-tool__table">
            <thead>
              <tr>
                <th class="exif-tool__th">{{ '区块' }}</th>
                <th class="exif-tool__th">{{ '标签' }}</th>
                <th class="exif-tool__th">{{ '值' }}</th>
              </tr>
            </thead>
            <tbody>
              <tr v-for="(row, idx) in exifRows" :key="`${row.ifd}-${row.tag}-${String(idx)}`">
                <td class="exif-tool__td">{{ row.ifd }}</td>
                <td class="exif-tool__td">{{ row.tag }}</td>
                <td class="exif-tool__td exif-tool__td--value">{{ row.value }}</td>
              </tr>
            </tbody>
          </table>
        </div>
      </template>
    </div>
  </ToolLayout>
</template>

<style scoped>
.exif-tool {
  display: flex;
  flex-direction: column;
  gap: 1rem;
}

.exif-tool__toolbar {
  display: flex;
  flex-wrap: wrap;
  gap: 0.5rem;
}

.exif-tool__btn {
  padding: 0.5rem 1rem;
  border: 1px solid var(--color-border);
  border-radius: var(--radius-md);
  background: var(--color-card-bg);
  cursor: pointer;
  font-weight: 500;
}

.exif-tool__btn:disabled {
  opacity: 0.45;
  cursor: not-allowed;
}

.exif-tool__btn--primary {
  background: var(--color-primary);
  color: white;
  border-color: var(--color-primary);
}

.exif-tool__btn--link {
  border-color: var(--color-primary);
  color: var(--color-primary);
  background: transparent;
}

.exif-tool__hint {
  margin: 0;
  font-size: 0.875rem;
  color: var(--color-text-secondary);
}

.exif-tool__count {
  color: var(--color-text);
}

.exif-tool__status {
  font-size: 0.875rem;
  color: var(--color-text-secondary);
}

.exif-tool__warn {
  margin: 0;
  color: var(--color-warning);
  font-size: 0.875rem;
}

.exif-tool__gps {
  display: flex;
  flex-direction: row;
  flex-wrap: wrap;
  align-items: center;
  gap: 0.75rem;
}

.exif-tool__gps-label {
  font-size: 0.875rem;
}

.exif-tool__table-wrap {
  overflow: auto;
  border: 1px solid var(--color-border);
  border-radius: var(--radius-md);
}

.exif-tool__table {
  width: 100%;
  border-collapse: collapse;
  font-size: 0.8125rem;
}

.exif-tool__th {
  text-align: left;
  padding: 0.5rem 0.75rem;
  background: var(--color-bg);
  color: var(--color-text-secondary);
  border-bottom: 1px solid var(--color-border);
}

.exif-tool__td {
  padding: 0.4rem 0.75rem;
  border-bottom: 1px solid var(--color-border);
  vertical-align: top;
}

.exif-tool__td--value {
  word-break: break-all;
}
</style>
