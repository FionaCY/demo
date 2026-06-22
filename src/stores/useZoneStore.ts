import { ref, computed } from 'vue'
import { defineStore } from 'pinia'
import type { Zone, ZoneVertex } from '@/types/surveillance'
import {
  MAX_SURVEILLANCE_ZONES,
  MIN_POLYGON_VERTICES,
  MAX_POLYGON_VERTICES,
} from '@/constant/limits'

const ZONE_PALETTE = ['#22c55e', '#3b82f6', '#eab308', '#a855f7', '#f97316'] as const
const DEFAULT_OPACITY = 0.3
const MAX_HISTORY = 50

type DrawingState = 'idle' | 'drawing'

export const useZoneStore = defineStore('zone', () => {
  const zones = ref<Zone[]>([])
  const drawingState = ref<DrawingState>('idle')
  const drawingVertices = ref<ZoneVertex[]>([])

  const undoStack = ref<Zone[][]>([])
  const redoStack = ref<Zone[][]>([])

  const canAddZone = computed(() => zones.value.length < MAX_SURVEILLANCE_ZONES)
  const canUndo = computed(() => undoStack.value.length > 0)
  const canRedo = computed(() => redoStack.value.length > 0)
  const isDrawing = computed(() => drawingState.value === 'drawing')

  function pushSnapshot(): void {
    undoStack.value = [
      ...undoStack.value.slice(-(MAX_HISTORY - 1)),
      structuredClone(zones.value),
    ]
    redoStack.value = []
  }

  function undo(): void {
    const prev = undoStack.value[undoStack.value.length - 1]
    if (!prev) {
      return
    }
    redoStack.value = [...redoStack.value, structuredClone(zones.value)]
    undoStack.value = undoStack.value.slice(0, -1)
    zones.value = structuredClone(prev)
  }

  function redo(): void {
    const next = redoStack.value[redoStack.value.length - 1]
    if (!next) {
      return
    }
    undoStack.value = [...undoStack.value, structuredClone(zones.value)]
    redoStack.value = redoStack.value.slice(0, -1)
    zones.value = structuredClone(next)
  }

  let nextZoneIndex = 0

  function startDrawing(): void {
    if (!canAddZone.value) {
      return
    }
    drawingState.value = 'drawing'
    drawingVertices.value = []
  }

  function addDrawingVertex(vertex: ZoneVertex): boolean {
    if (drawingState.value !== 'drawing') {
      return false
    }
    drawingVertices.value = [...drawingVertices.value, vertex]
    if (drawingVertices.value.length >= MAX_POLYGON_VERTICES) {
      finishDrawing()
      return true
    }
    return false
  }

  function finishDrawing(name?: string): Zone | null {
    if (drawingVertices.value.length < MIN_POLYGON_VERTICES) {
      return null
    }
    pushSnapshot()
    nextZoneIndex += 1
    const colorIndex = zones.value.length % ZONE_PALETTE.length
    const newZone: Zone = {
      id: crypto.randomUUID(),
      name: name ?? `区域-${String(nextZoneIndex)}`,
      color: ZONE_PALETTE[colorIndex] ?? ZONE_PALETTE[0]!,
      opacity: DEFAULT_OPACITY,
      vertices: [...drawingVertices.value],
    }
    zones.value = [...zones.value, newZone]
    drawingState.value = 'idle'
    drawingVertices.value = []
    return newZone
  }

  function cancelDrawing(): void {
    drawingState.value = 'idle'
    drawingVertices.value = []
  }

  function deleteZone(zoneId: string): void {
    pushSnapshot()
    zones.value = zones.value.filter((z: Zone) => z.id !== zoneId)
  }

  function updateZoneVertices(zoneId: string, vertices: ZoneVertex[]): void {
    zones.value = zones.value.map((z: Zone) =>
      z.id === zoneId ? { ...z, vertices: [...vertices] } : z,
    )
  }

  function updateZoneVerticesWithHistory(zoneId: string, vertices: ZoneVertex[]): void {
    pushSnapshot()
    updateZoneVertices(zoneId, vertices)
  }

  function replaceZones(newZones: Zone[]): void {
    zones.value = structuredClone(newZones)
  }

  function clearZones(): void {
    if (zones.value.length === 0) {
      return
    }
    pushSnapshot()
    zones.value = []
  }

  function reset(): void {
    zones.value = []
    drawingState.value = 'idle'
    drawingVertices.value = []
    undoStack.value = []
    redoStack.value = []
    nextZoneIndex = 0
  }

  return {
    zones,
    drawingState,
    drawingVertices,
    canAddZone,
    canUndo,
    canRedo,
    isDrawing,
    startDrawing,
    addDrawingVertex,
    finishDrawing,
    cancelDrawing,
    deleteZone,
    updateZoneVertices,
    updateZoneVerticesWithHistory,
    replaceZones,
    clearZones,
    undo,
    redo,
    reset,
  }
})
