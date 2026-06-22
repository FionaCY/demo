<template>
  <ToolLayout :title="t('SurveillanceDashboard.title')">
    <div class="surveillance flex flex-col gap-6">
      <div class="surveillance__top flex flex-col gap-4 lg:flex-row">
        <div class="surveillance__video flex-1">
          <div class="surveillance__source-bar mb-3 flex flex-wrap items-center gap-3">
            <span class="text-sm text-[var(--color-text-secondary)]">
              {{ $t('SurveillanceDashboard.sourceLabel') }}:
              <span class="font-medium text-[var(--color-text)]">{{ sourceLabel }}</span>
            </span>
            <button
              type="button"
              class="rounded-md border border-[var(--color-border)] bg-white px-3 py-1.5 text-sm text-[var(--color-text)] hover:bg-[var(--color-fill-2)]"
              @click="handleStartWebcam"
            >
              {{ $t('SurveillanceDashboard.sourceWebcam') }}
            </button>
            <label
              class="cursor-pointer rounded-md border border-[var(--color-border)] bg-white px-3 py-1.5 text-sm text-[var(--color-text)] hover:bg-[var(--color-fill-2)]"
            >
              {{ $t('SurveillanceDashboard.sourceFile') }}
              <input
                type="file"
                accept="video/*"
                class="hidden"
                @change="handleFileChange"
              />
            </label>
          </div>

          <p
            v-if="videoSourceStore.errorCode"
            class="mb-3 text-sm text-[var(--color-danger)]"
            role="alert"
          >
            {{ errorMessage }}
          </p>

          <VideoSurface
            ref="videoSurfaceRef"
            class="min-h-[360px]"
            :is-drawing-mode="zoneStore.isDrawing"
          >
            <template #default="{ stageWidth, stageHeight }">
              <ZoneCanvas
                :stage-width="stageWidth"
                :stage-height="stageHeight"
                :is-edit-mode="isEditMode"
              />
            </template>
          </VideoSurface>

          <div class="surveillance__zone-bar mt-3 flex flex-wrap items-center gap-3">
            <button
              type="button"
              class="rounded-md border border-[var(--color-border)] bg-white px-3 py-1.5 text-sm text-[var(--color-text)] hover:bg-[var(--color-fill-2)] disabled:cursor-not-allowed disabled:opacity-50"
              :disabled="!zoneStore.canAddZone || zoneStore.isDrawing"
              @click="handleStartDrawing"
            >
              {{ zoneStore.isDrawing ? $t('ZoneEditor.drawing') : $t('ZoneEditor.addZone') }}
            </button>
            <button
              v-if="zoneStore.isDrawing"
              type="button"
              class="rounded-md border border-[var(--color-border)] bg-white px-3 py-1.5 text-sm text-[var(--color-danger)] hover:bg-[var(--color-fill-2)]"
              @click="zoneStore.cancelDrawing()"
            >
              {{ $t('GlobalActions.cancel') }}
            </button>
            <button
              v-if="zoneStore.isDrawing && zoneStore.drawingVertices.length >= 3"
              type="button"
              class="rounded-md bg-[var(--color-primary)] px-3 py-1.5 text-sm font-medium text-white hover:opacity-90"
              @click="zoneStore.finishDrawing()"
            >
              {{ $t('GlobalActions.confirm') }}
            </button>

            <div class="ml-auto flex items-center gap-2">
              <button
                type="button"
                class="rounded-md border border-[var(--color-border)] bg-white px-2 py-1 text-xs text-[var(--color-text-secondary)] hover:bg-[var(--color-fill-2)] disabled:opacity-50"
                :disabled="!zoneStore.canUndo"
                :title="$t('ZoneDragEdit.undo')"
                @click="zoneStore.undo()"
              >
                {{ $t('ZoneDragEdit.undo') }}
              </button>
              <button
                type="button"
                class="rounded-md border border-[var(--color-border)] bg-white px-2 py-1 text-xs text-[var(--color-text-secondary)] hover:bg-[var(--color-fill-2)] disabled:opacity-50"
                :disabled="!zoneStore.canRedo"
                :title="$t('ZoneDragEdit.redo')"
                @click="zoneStore.redo()"
              >
                {{ $t('ZoneDragEdit.redo') }}
              </button>
              <label class="flex items-center gap-1.5 text-xs text-[var(--color-text-secondary)]">
                <input v-model="isEditMode" type="checkbox" class="rounded" />
                {{ $t('ZoneEditor.editMode') }}
              </label>
            </div>
          </div>
        </div>

        <aside class="surveillance__sidebar flex w-full flex-col gap-4 lg:w-72">
          <div class="rounded-lg border border-[var(--color-border)] bg-[var(--color-card-bg)] p-4">
            <h3 class="mb-3 text-sm font-medium text-[var(--color-text)]">
              {{ $t('ZoneEditor.zoneCount', { count: zoneStore.zones.length }) }}
            </h3>
            <p
              v-if="zoneStore.zones.length === 0"
              class="text-xs text-[var(--color-text-secondary)]"
            >
              {{ $t('ZoneEditor.noZones') }}
            </p>
            <ul class="flex flex-col gap-2">
              <li
                v-for="zone in zoneStore.zones"
                :key="zone.id"
                class="flex items-center gap-2 rounded-md border border-[var(--color-border)] px-3 py-2"
              >
                <span
                  class="inline-block h-3 w-3 shrink-0 rounded-full"
                  :style="{ backgroundColor: zone.color }"
                />
                <span class="flex-1 truncate text-sm text-[var(--color-text)]">{{ zone.name }}</span>
                <button
                  type="button"
                  class="text-xs text-[var(--color-danger)] hover:underline"
                  @click="zoneStore.deleteZone(zone.id)"
                >
                  {{ $t('ZoneEditor.deleteZone') }}
                </button>
              </li>
            </ul>
          </div>

          <PtzPanel />
          <MotionPanel
            :can-toggle="videoSourceStore.isActive && zoneStore.zones.length > 0"
            @toggle="handleMotionToggle"
          />
        </aside>
      </div>
    </div>
  </ToolLayout>
</template>

<script setup lang="ts">
import { ref, computed, onBeforeUnmount, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import { ToolLayout } from '@/components/tool-layout'
import { useVideoSourceStore } from '@/stores/useVideoSourceStore'
import { useZoneStore } from '@/stores/useZoneStore'
import { useMotionDetectionStore } from '@/stores/useMotionDetectionStore'
import VideoSurface from './components/VideoSurface.vue'
import ZoneCanvas from './components/ZoneCanvas.vue'
import PtzPanel from './components/PtzPanel.vue'
import MotionPanel from './components/MotionPanel.vue'

const { t } = useI18n()
const videoSourceStore = useVideoSourceStore()
const zoneStore = useZoneStore()
const motionStore = useMotionDetectionStore()

const videoSurfaceRef = ref<InstanceType<typeof VideoSurface> | null>(null)
const isEditMode = ref(false)

const sourceLabel = computed(() => {
  if (videoSourceStore.sourceType === 'webcam') {
    return t('SurveillanceDashboard.sourceWebcam')
  }
  if (videoSourceStore.sourceType === 'file') {
    return t('SurveillanceDashboard.sourceFile')
  }
  return t('SurveillanceDashboard.sourceNone')
})

const errorMessage = computed(() => {
  const code = videoSourceStore.errorCode
  if (!code) {
    return ''
  }
  const key = `SurveillanceDashboard.${code}` as const
  return t(key)
})

async function handleStartWebcam(): Promise<void> {
  motionStore.stop()
  await videoSourceStore.startWebcam()
}

function handleFileChange(event: Event): void {
  const target = event.target as HTMLInputElement
  const file = target.files?.[0]
  if (!file) {
    return
  }
  motionStore.stop()
  videoSourceStore.loadFile(file)
  target.value = ''
}

function handleStartDrawing(): void {
  isEditMode.value = false
  zoneStore.startDrawing()
}

function handleMotionToggle(enabled: boolean): void {
  if (enabled) {
    const videoEl = videoSurfaceRef.value?.getVideoElement()
    if (videoEl && zoneStore.zones.length > 0) {
      motionStore.start(videoEl, zoneStore.zones)
    }
  } else {
    motionStore.stop()
  }
}

watch(
  () => zoneStore.zones,
  (newZones) => {
    if (motionStore.isEnabled) {
      motionStore.updateZones(newZones)
    }
  },
  { deep: true },
)

onBeforeUnmount(() => {
  motionStore.stop()
  videoSourceStore.reset()
  zoneStore.reset()
})
</script>
