import { ref, computed } from 'vue'
import { defineStore } from 'pinia'
import type { PtzTransform, PresetRecord, Zone } from '@/types/surveillance'

const STORAGE_KEY = 'wasm-nas-demo-ptz-presets-v1'
const PAN_STEP = 24
const ZOOM_MIN = 1
const ZOOM_MAX = 3
const ZOOM_STEP = 0.25

interface PersistedState {
  activePresetId: string | null
  presets: Record<string, PresetRecord>
}

function defaultTransform(): PtzTransform {
  return { panX: 0, panY: 0, zoom: 1 }
}

function loadFromStorage(): PersistedState {
  try {
    const raw = localStorage.getItem(STORAGE_KEY)
    if (raw) {
      return JSON.parse(raw) as PersistedState
    }
  } catch (error: unknown) {
    console.error('Failed to load PTZ presets from localStorage', error)
  }
  return { activePresetId: null, presets: {} }
}

function saveToStorage(state: PersistedState): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state))
  } catch (error: unknown) {
    console.error('Failed to save PTZ presets to localStorage', error)
  }
}

export const usePtzDemoStore = defineStore('ptzDemo', () => {
  const persisted = loadFromStorage()
  const transform = ref<PtzTransform>(defaultTransform())
  const presets = ref<Map<string, PresetRecord>>(
    new Map(Object.entries(persisted.presets)),
  )
  const activePresetId = ref<string | null>(persisted.activePresetId)

  const presetList = computed(() => [...presets.value.values()])

  function clampPan(value: number, containerSize: number, zoom: number): number {
    const maxPan = Math.max(0, (containerSize * zoom - containerSize) / 2)
    return Math.max(-maxPan, Math.min(maxPan, value))
  }

  function nudgePan(
    direction: 'up' | 'down' | 'left' | 'right',
    containerWidth: number,
    containerHeight: number,
  ): void {
    const step = PAN_STEP / transform.value.zoom
    const t = { ...transform.value }
    if (direction === 'up') {
      t.panY += step
    } else if (direction === 'down') {
      t.panY -= step
    } else if (direction === 'left') {
      t.panX += step
    } else {
      t.panX -= step
    }
    t.panX = clampPan(t.panX, containerWidth, t.zoom)
    t.panY = clampPan(t.panY, containerHeight, t.zoom)
    transform.value = t
  }

  function setZoom(value: number): void {
    transform.value = {
      ...transform.value,
      zoom: Math.max(ZOOM_MIN, Math.min(ZOOM_MAX, value)),
    }
  }

  function zoomIn(): void {
    setZoom(transform.value.zoom + ZOOM_STEP)
  }

  function zoomOut(): void {
    setZoom(transform.value.zoom - ZOOM_STEP)
  }

  function resetView(): void {
    transform.value = defaultTransform()
    activePresetId.value = null
  }

  function persistState(): void {
    const entries = Object.fromEntries(presets.value)
    saveToStorage({ activePresetId: activePresetId.value, presets: entries })
  }

  function saveCurrentAsPreset(name: string, currentZones: Zone[]): PresetRecord {
    const record: PresetRecord = {
      id: crypto.randomUUID(),
      name,
      transform: structuredClone(transform.value),
      zones: structuredClone(currentZones),
    }
    presets.value = new Map([...presets.value, [record.id, record]])
    activePresetId.value = record.id
    persistState()
    return record
  }

  function applyPreset(id: string): PresetRecord | null {
    const record = presets.value.get(id)
    if (!record) {
      return null
    }
    transform.value = structuredClone(record.transform)
    activePresetId.value = id
    return structuredClone(record)
  }

  function deletePreset(id: string): void {
    presets.value = new Map(
      [...presets.value].filter(([key]) => key !== id),
    )
    if (activePresetId.value === id) {
      activePresetId.value = null
    }
    persistState()
  }

  function reset(): void {
    transform.value = defaultTransform()
    presets.value = new Map()
    activePresetId.value = null
    persistState()
  }

  return {
    transform,
    presets,
    activePresetId,
    presetList,
    nudgePan,
    setZoom,
    zoomIn,
    zoomOut,
    resetView,
    saveCurrentAsPreset,
    applyPreset,
    deletePreset,
    reset,
  }
})
