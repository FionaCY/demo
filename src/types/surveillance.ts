/**
 * Relative vertex coordinate (0–1 range), resolution-independent.
 */
export interface ZoneVertex {
  /** 0–1, relative to stage width */
  xRatio: number
  /** 0–1, relative to stage height */
  yRatio: number
}

/**
 * A single detection zone (closed polygon).
 */
export interface Zone {
  /** Unique id */
  id: string
  /** User-facing zone name */
  name: string
  /** Hex color for rendering */
  color: string
  /** Fill opacity (0–1) */
  opacity: number
  /** Ordered polygon vertices */
  vertices: ZoneVertex[]
}

/**
 * CSS transform state simulating PTZ camera movement.
 */
export interface PtzTransform {
  /** Horizontal pan offset in pixels */
  panX: number
  /** Vertical pan offset in pixels */
  panY: number
  /** Zoom factor (1 = no zoom) */
  zoom: number
}

/**
 * A saved PTZ preset with associated zone configuration.
 */
export interface PresetRecord {
  /** Unique preset id */
  id: string
  /** User-facing preset name */
  name: string
  /** Camera transform state */
  transform: PtzTransform
  /** Zone configuration for this preset */
  zones: Zone[]
}

/**
 * Video source type.
 */
export type VideoSourceType = 'webcam' | 'file' | 'none'

/**
 * Motion detection sensitivity level.
 */
export type MotionSensitivity = 'low' | 'medium' | 'high'

/**
 * Per-zone motion detection result from the worker.
 */
export interface ZoneMotionScore {
  /** Zone id */
  zoneId: string
  /** Motion score 0–1 */
  score: number
  /** Whether motion exceeds threshold */
  isMotion: boolean
}
