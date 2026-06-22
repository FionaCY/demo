import type {
  FaceLandmarker,
  FilesetResolver,
  ImageSegmenter,
} from '@mediapipe/tasks-vision'

type VisionTasksModule = typeof import('@mediapipe/tasks-vision')

export type ImageLabModelKind = 'image-segmenter' | 'face-landmarker'

export interface ImageLabModelManifestEntry {
  id: string
  kind: ImageLabModelKind
  version: string
  fileName: string
  description: string
}

export interface VisionModels {
  segmenter: ImageSegmenter
  faceLandmarker: FaceLandmarker
}

export const IMAGE_LAB_MODEL_MANIFEST = {
  portraitSegmenter: {
    id: 'portrait-segmenter',
    kind: 'image-segmenter',
    version: '1.0.0',
    fileName: 'selfie-segmenter-v1.task',
    description: '人像分割模型，输出前景 confidence mask。',
  },
  faceLandmarker: {
    id: 'face-landmarker',
    kind: 'face-landmarker',
    version: '1.0.0',
    fileName: 'face-landmarker-v1.task',
    description: '人脸关键点模型，用于人脸感知裁切和质量判断。',
  },
} as const satisfies Record<string, ImageLabModelManifestEntry>

const MODEL_BASE_PATH = '/models/image-lab'
const MEDIAPIPE_WASM_BASE_PATH = '/node_modules/@mediapipe/tasks-vision/wasm'

let visionModulePromise: Promise<VisionTasksModule> | null = null
let filesetPromise: Promise<Awaited<ReturnType<typeof FilesetResolver.forVisionTasks>>> | null = null
let modelsPromise: Promise<VisionModels> | null = null

export function getModelAssetUrl(entry: ImageLabModelManifestEntry): string {
  return `${MODEL_BASE_PATH}/${entry.fileName}`
}

async function loadVisionTasksModule(): Promise<VisionTasksModule> {
  visionModulePromise ??= import('@mediapipe/tasks-vision')
  return visionModulePromise
}

async function loadVisionFileset() {
  if (!filesetPromise) {
    const { FilesetResolver: Resolver } = await loadVisionTasksModule()
    filesetPromise = Resolver.forVisionTasks(MEDIAPIPE_WASM_BASE_PATH)
  }
  return filesetPromise
}

export async function loadImageLabVisionModels(): Promise<VisionModels> {
  if (modelsPromise) {
    return modelsPromise
  }

  modelsPromise = (async () => {
    const [{ ImageSegmenter: Segmenter, FaceLandmarker: Landmarker }, fileset] = await Promise.all([
      loadVisionTasksModule(),
      loadVisionFileset(),
    ])

    const segmenter = await Segmenter.createFromOptions(fileset, {
      baseOptions: {
        modelAssetPath: getModelAssetUrl(IMAGE_LAB_MODEL_MANIFEST.portraitSegmenter),
        delegate: 'CPU',
      },
      runningMode: 'IMAGE',
      outputConfidenceMasks: true,
      outputCategoryMask: false,
    })

    const faceLandmarker = await Landmarker.createFromOptions(fileset, {
      baseOptions: {
        modelAssetPath: getModelAssetUrl(IMAGE_LAB_MODEL_MANIFEST.faceLandmarker),
        delegate: 'CPU',
      },
      runningMode: 'IMAGE',
      numFaces: 1,
      minFaceDetectionConfidence: 0.5,
      minFacePresenceConfidence: 0.5,
    })

    return { segmenter, faceLandmarker }
  })()

  return modelsPromise
}
