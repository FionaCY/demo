<template>
  <v-stage
    ref="stageRef"
    :config="stageConfig"
    @click="handleStageClick"
    @dblclick="handleStageDblClick"
  >
    <v-layer>
      <template v-for="zone in zoneStore.zones" :key="zone.id">
        <v-line
          :config="{
            points: zoneToPoints(zone),
            closed: true,
            fill: zone.color,
            opacity: zoneMotionOpacity(zone),
            stroke: zoneStrokeColor(zone),
            strokeWidth: 2,
            listening: false,
          }"
        />
        <v-circle
          v-for="(vertex, vIdx) in zone.vertices"
          :key="`${zone.id}-v${String(vIdx)}`"
          :config="{
            x: vertex.xRatio * stageWidth,
            y: vertex.yRatio * stageHeight,
            radius: isEditMode ? 8 : 5,
            fill: zone.color,
            stroke: '#0f172a',
            strokeWidth: 1,
            draggable: isEditMode,
          }"
          @dragmove="(e: KonvaEventObject) => handleVertexDrag(zone.id, vIdx, e)"
          @dragend="(e: KonvaEventObject) => handleVertexDragEnd(zone.id, vIdx, e)"
          @contextmenu="(e: KonvaEventObject) => handleVertexContextMenu(zone.id, vIdx, e)"
        />
      </template>

      <v-line
        v-if="zoneStore.isDrawing && drawingPoints.length >= 2"
        :config="{
          points: drawingPoints,
          closed: false,
          stroke: '#22c55e',
          strokeWidth: 2,
          dash: [6, 3],
          listening: false,
        }"
      />
      <v-circle
        v-for="(vertex, dvIdx) in zoneStore.drawingVertices"
        :key="`draw-${String(dvIdx)}`"
        :config="{
          x: vertex.xRatio * stageWidth,
          y: vertex.yRatio * stageHeight,
          radius: 6,
          fill: '#22c55e',
          stroke: '#0f172a',
          strokeWidth: 1,
          listening: false,
        }"
      />
    </v-layer>
  </v-stage>
</template>

<script setup lang="ts">
import { computed, onMounted, onBeforeUnmount } from 'vue'
import { useZoneStore } from '@/stores/useZoneStore'
import { useMotionDetectionStore } from '@/stores/useMotionDetectionStore'
import type { Zone, ZoneVertex } from '@/types/surveillance'
import { MIN_POLYGON_VERTICES } from '@/constant/limits'

interface KonvaEventObject {
  target: { x: () => number; y: () => number }
  evt: Event
  cancelBubble: boolean
}

interface ZoneCanvasProps {
  /** Stage width in CSS pixels */
  stageWidth: number
  /** Stage height in CSS pixels */
  stageHeight: number
  /** Whether editing (drag/delete) is enabled */
  isEditMode?: boolean
}

const props = withDefaults(defineProps<ZoneCanvasProps>(), {
  isEditMode: false,
})

const zoneStore = useZoneStore()
const motionStore = useMotionDetectionStore()

const stageConfig = computed(() => ({
  width: props.stageWidth,
  height: props.stageHeight,
}))

const drawingPoints = computed((): number[] =>
  zoneStore.drawingVertices.flatMap((v: ZoneVertex) => [
    v.xRatio * props.stageWidth,
    v.yRatio * props.stageHeight,
  ]),
)

function zoneToPoints(zone: Zone): number[] {
  return zone.vertices.flatMap((v: ZoneVertex) => [
    v.xRatio * props.stageWidth,
    v.yRatio * props.stageHeight,
  ])
}

function zoneMotionOpacity(zone: Zone): number {
  if (!motionStore.isEnabled) {
    return zone.opacity
  }
  const zoneScore = motionStore.zoneScores.find((s) => s.zoneId === zone.id)
  if (zoneScore?.isMotion) {
    return Math.min(zone.opacity + 0.3, 0.7)
  }
  return zone.opacity
}

function zoneStrokeColor(zone: Zone): string {
  if (!motionStore.isEnabled) {
    return zone.color
  }
  const zoneScore = motionStore.zoneScores.find((s) => s.zoneId === zone.id)
  if (zoneScore?.isMotion) {
    return '#ef4444'
  }
  return zone.color
}

function clamp(value: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, value))
}

function getPointerRatio(event: KonvaEventObject): ZoneVertex | null {
  const x = event.target.x?.()
  const y = event.target.y?.()
  if (typeof x !== 'number' || typeof y !== 'number') {
    return null
  }
  return {
    xRatio: clamp(x / props.stageWidth, 0, 1),
    yRatio: clamp(y / props.stageHeight, 0, 1),
  }
}

function handleStageClick(event: KonvaEventObject): void {
  if (!zoneStore.isDrawing) {
    return
  }
  const konvaEvent = event as unknown as { target: { getStage: () => { getPointerPosition: () => { x: number; y: number } | null } } }
  const stage = konvaEvent.target.getStage?.()
  const pos = stage?.getPointerPosition?.()
  if (!pos) {
    return
  }
  const vertex: ZoneVertex = {
    xRatio: clamp(pos.x / props.stageWidth, 0, 1),
    yRatio: clamp(pos.y / props.stageHeight, 0, 1),
  }
  zoneStore.addDrawingVertex(vertex)
}

function handleStageDblClick(): void {
  if (!zoneStore.isDrawing) {
    return
  }
  zoneStore.finishDrawing()
}

function handleVertexDrag(zoneId: string, vertexIdx: number, event: KonvaEventObject): void {
  if (!props.isEditMode) {
    return
  }
  const zone = zoneStore.zones.find((z: Zone) => z.id === zoneId)
  if (!zone) {
    return
  }
  const newRatio = getPointerRatio(event)
  if (!newRatio) {
    return
  }
  const updatedVertices = zone.vertices.map((v: ZoneVertex, i: number) =>
    i === vertexIdx ? newRatio : v,
  )
  zoneStore.updateZoneVertices(zoneId, updatedVertices)
}

function handleVertexDragEnd(zoneId: string, vertexIdx: number, event: KonvaEventObject): void {
  if (!props.isEditMode) {
    return
  }
  const zone = zoneStore.zones.find((z: Zone) => z.id === zoneId)
  if (!zone) {
    return
  }
  const newRatio = getPointerRatio(event)
  if (!newRatio) {
    return
  }
  const updatedVertices = zone.vertices.map((v: ZoneVertex, i: number) =>
    i === vertexIdx ? newRatio : v,
  )
  zoneStore.updateZoneVerticesWithHistory(zoneId, updatedVertices)
}

function handleVertexContextMenu(zoneId: string, vertexIdx: number, event: KonvaEventObject): void {
  event.evt.preventDefault()
  if (!props.isEditMode) {
    return
  }
  const zone = zoneStore.zones.find((z: Zone) => z.id === zoneId)
  if (!zone || zone.vertices.length <= MIN_POLYGON_VERTICES) {
    return
  }
  zoneStore.updateZoneVerticesWithHistory(
    zoneId,
    zone.vertices.filter((_: ZoneVertex, i: number) => i !== vertexIdx),
  )
}

function handleKeydown(event: KeyboardEvent): void {
  if (event.key === 'Enter' && zoneStore.isDrawing) {
    zoneStore.finishDrawing()
    return
  }
  if (event.key === 'Escape' && zoneStore.isDrawing) {
    zoneStore.cancelDrawing()
    return
  }
  const isCtrlOrMeta = event.ctrlKey || event.metaKey
  if (isCtrlOrMeta && event.key === 'z' && !event.shiftKey) {
    event.preventDefault()
    zoneStore.undo()
  } else if (isCtrlOrMeta && event.key === 'z' && event.shiftKey) {
    event.preventDefault()
    zoneStore.redo()
  }
}

onMounted(() => {
  window.addEventListener('keydown', handleKeydown)
})

onBeforeUnmount(() => {
  window.removeEventListener('keydown', handleKeydown)
})
</script>
