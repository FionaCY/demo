import { pointInPolygon } from './pointInPolygon'

interface ZoneDef {
  id: string
  flatVertices: number[]
}

interface SetupMessage {
  type: 'setup'
  width: number
  height: number
  zones: ZoneDef[]
}

interface FrameMessage {
  type: 'frame'
  gray: Uint8Array
  threshold: number
  scoreThreshold: number
}

interface UpdateZonesMessage {
  type: 'updateZones'
  zones: ZoneDef[]
  width: number
  height: number
}

type WorkerMessage = SetupMessage | FrameMessage | UpdateZonesMessage

let width = 0
let height = 0
let prevGray: Uint8Array | null = null
let mask: Uint8Array | null = null
let zoneLabels: Uint8Array | null = null
let zoneDefs: ZoneDef[] = []

function buildMask(w: number, h: number, zones: ZoneDef[]): { mask: Uint8Array; labels: Uint8Array } {
  const totalPixels = w * h
  const newMask = new Uint8Array(totalPixels)
  const labels = new Uint8Array(totalPixels)
  for (let y = 0; y < h; y += 1) {
    for (let x = 0; x < w; x += 1) {
      const idx = y * w + x
      for (let z = 0; z < zones.length; z += 1) {
        const zone = zones[z]
        if (zone && pointInPolygon(x, y, zone.flatVertices)) {
          newMask[idx] = 1
          labels[idx] = z + 1
          break
        }
      }
    }
  }
  return { mask: newMask, labels }
}

function processFrame(gray: Uint8Array, threshold: number, scoreThreshold: number): void {
  if (!mask || !prevGray || !zoneLabels) {
    prevGray = gray
    self.postMessage({ type: 'result', zoneScores: [], globalScore: 0 })
    return
  }
  const totalPixels = width * height
  let totalMasked = 0
  let totalChanged = 0
  const zoneCounts = new Map<number, { masked: number; changed: number }>()

  for (let z = 0; z < zoneDefs.length; z += 1) {
    zoneCounts.set(z + 1, { masked: 0, changed: 0 })
  }

  for (let i = 0; i < totalPixels; i += 1) {
    if (mask[i] === 0) {
      continue
    }
    totalMasked += 1
    const label = zoneLabels[i]!
    const entry = zoneCounts.get(label)
    if (entry) {
      entry.masked += 1
    }
    const diff = Math.abs((gray[i] ?? 0) - (prevGray[i] ?? 0))
    if (diff > threshold) {
      totalChanged += 1
      if (entry) {
        entry.changed += 1
      }
    }
  }

  prevGray = gray
  const globalScore = totalMasked > 0 ? totalChanged / totalMasked : 0
  const zoneScores = zoneDefs.map((zone, idx) => {
    const entry = zoneCounts.get(idx + 1)
    const score = entry && entry.masked > 0 ? entry.changed / entry.masked : 0
    return {
      zoneId: zone.id,
      score,
      isMotion: score > scoreThreshold,
    }
  })

  self.postMessage({ type: 'result', zoneScores, globalScore })
}

self.addEventListener('message', (event: MessageEvent<WorkerMessage>) => {
  const msg = event.data
  if (msg.type === 'setup' || msg.type === 'updateZones') {
    width = msg.width
    height = msg.height
    zoneDefs = msg.zones
    const result = buildMask(width, height, msg.zones)
    mask = result.mask
    zoneLabels = result.labels
    prevGray = null
  } else if (msg.type === 'frame') {
    processFrame(msg.gray, msg.threshold, msg.scoreThreshold)
  }
})
