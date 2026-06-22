/// <reference types="vite/client" />

declare module '*.vue' {
  import type { DefineComponent } from 'vue'
  const component: DefineComponent<Record<string, unknown>, Record<string, unknown>, unknown>
  export default component
}

declare module 'piexifjs' {
  export interface PiexifDict extends Record<string, unknown> {
    '0th'?: Record<string, unknown>
    Exif?: Record<string, unknown>
    GPS?: Record<string, unknown>
    '1st'?: Record<string, unknown>
  }

  interface PiexifStatic {
    load: (jpegDataUrl: string) => PiexifDict
    remove: (jpegDataUrl: string) => string
    dump: (exifObj: PiexifDict) => string
    insert: (exifBytes: string, jpegDataUrl: string) => string
    GPSHelper: {
      dmsRationalToDeg: (dms: number[][], ref: string) => number
    }
  }

  const piexif: PiexifStatic
  export default piexif
}
