import JSZip from 'jszip'

interface DownloadItem {
  fileName: string
  blob: Blob
}

export function useFileDownload() {
  function downloadBlob(blob: Blob, fileName: string): void {
    const url = URL.createObjectURL(blob)
    const link = document.createElement('a')
    link.href = url
    link.download = fileName
    document.body.appendChild(link)
    link.click()
    document.body.removeChild(link)
    URL.revokeObjectURL(url)
  }

  async function downloadAsZip(items: DownloadItem[], zipFileName: string): Promise<void> {
    const zip = new JSZip()
    for (const item of items) {
      zip.file(item.fileName, item.blob)
    }
    const zipBlob = await zip.generateAsync({ type: 'blob' })
    downloadBlob(zipBlob, zipFileName)
  }

  return { downloadBlob, downloadAsZip }
}
