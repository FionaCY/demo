<template>
  <div class="ptz-panel flex flex-col gap-4 rounded-lg border border-[var(--color-border)] bg-[var(--color-card-bg)] p-4">
    <div class="flex items-center justify-between">
      <h3 class="text-sm font-medium text-[var(--color-text)]">
        {{ $t('PtzPanel.title') }}
      </h3>
      <span class="rounded-full bg-[var(--color-fill-2)] px-2 py-0.5 text-xs text-[var(--color-text-secondary)]">
        {{ $t('PtzPanel.simLabel') }}
      </span>
    </div>

    <div class="ptz-panel__dpad grid grid-cols-3 gap-1 self-center">
      <div />
      <button
        type="button"
        class="ptz-panel__btn rounded-md border border-[var(--color-border)] bg-white p-2 text-[var(--color-text)] hover:bg-[var(--color-fill-2)]"
        :title="$t('PtzPanel.panUp')"
        @click="handlePan('up')"
      >
        <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="m18 15-6-6-6 6"/></svg>
      </button>
      <div />
      <button
        type="button"
        class="ptz-panel__btn rounded-md border border-[var(--color-border)] bg-white p-2 text-[var(--color-text)] hover:bg-[var(--color-fill-2)]"
        :title="$t('PtzPanel.panLeft')"
        @click="handlePan('left')"
      >
        <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="m15 18-6-6 6-6"/></svg>
      </button>
      <button
        type="button"
        class="ptz-panel__btn rounded-md border border-[var(--color-border)] bg-white p-2 text-[var(--color-text)] hover:bg-[var(--color-fill-2)]"
        :title="$t('PtzPanel.resetView')"
        @click="ptzStore.resetView()"
      >
        <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="3"/></svg>
      </button>
      <button
        type="button"
        class="ptz-panel__btn rounded-md border border-[var(--color-border)] bg-white p-2 text-[var(--color-text)] hover:bg-[var(--color-fill-2)]"
        :title="$t('PtzPanel.panRight')"
        @click="handlePan('right')"
      >
        <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="m9 18 6-6-6-6"/></svg>
      </button>
      <div />
      <button
        type="button"
        class="ptz-panel__btn rounded-md border border-[var(--color-border)] bg-white p-2 text-[var(--color-text)] hover:bg-[var(--color-fill-2)]"
        :title="$t('PtzPanel.panDown')"
        @click="handlePan('down')"
      >
        <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="m6 9 6 6 6-6"/></svg>
      </button>
      <div />
    </div>

    <div class="ptz-panel__zoom flex items-center gap-2">
      <button
        type="button"
        class="rounded-md border border-[var(--color-border)] bg-white p-1.5 text-[var(--color-text)] hover:bg-[var(--color-fill-2)]"
        :title="$t('PtzPanel.zoomOut')"
        @click="ptzStore.zoomOut()"
      >
        <svg xmlns="http://www.w3.org/2000/svg" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M5 12h14"/></svg>
      </button>
      <input
        :value="ptzStore.transform.zoom"
        type="range"
        min="1"
        max="3"
        step="0.25"
        class="flex-1"
        @input="handleZoomInput"
      />
      <button
        type="button"
        class="rounded-md border border-[var(--color-border)] bg-white p-1.5 text-[var(--color-text)] hover:bg-[var(--color-fill-2)]"
        :title="$t('PtzPanel.zoomIn')"
        @click="ptzStore.zoomIn()"
      >
        <svg xmlns="http://www.w3.org/2000/svg" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M5 12h14"/><path d="M12 5v14"/></svg>
      </button>
      <span class="w-10 text-right text-xs tabular-nums text-[var(--color-text-secondary)]">
        {{ zoomLabel }}
      </span>
    </div>

    <div class="ptz-panel__presets flex flex-col gap-2">
      <div class="flex items-center justify-between">
        <span class="text-xs font-medium text-[var(--color-text-secondary)]">
          {{ $t('PtzPanel.presets') }}
        </span>
        <button
          type="button"
          class="text-xs text-[var(--color-primary)] hover:underline"
          @click="handleSavePreset"
        >
          {{ $t('PtzPanel.savePreset') }}
        </button>
      </div>
      <div
        v-for="preset in ptzStore.presetList"
        :key="preset.id"
        class="flex items-center gap-2 rounded-md border border-[var(--color-border)] px-3 py-1.5"
        :class="preset.id === ptzStore.activePresetId ? 'bg-[var(--color-primary-1)]' : 'bg-white'"
      >
        <span class="flex-1 truncate text-sm text-[var(--color-text)]">{{ preset.name }}</span>
        <button
          type="button"
          class="text-xs text-[var(--color-primary)] hover:underline"
          @click="handleApplyPreset(preset.id)"
        >
          {{ $t('PtzPanel.applyPreset') }}
        </button>
        <button
          type="button"
          class="text-xs text-[var(--color-danger)] hover:underline"
          @click="ptzStore.deletePreset(preset.id)"
        >
          {{ $t('PtzPanel.deletePreset') }}
        </button>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed } from 'vue'
import { usePtzDemoStore } from '@/stores/usePtzDemoStore'
import { useZoneStore } from '@/stores/useZoneStore'
import { useI18n } from 'vue-i18n'

const { t } = useI18n()
const ptzStore = usePtzDemoStore()
const zoneStore = useZoneStore()

const CONTAINER_WIDTH = 640
const CONTAINER_HEIGHT = 480

const zoomLabel = computed(() => `${String(ptzStore.transform.zoom.toFixed(1))}x`)

function handlePan(direction: 'up' | 'down' | 'left' | 'right'): void {
  ptzStore.nudgePan(direction, CONTAINER_WIDTH, CONTAINER_HEIGHT)
}

function handleZoomInput(event: Event): void {
  const target = event.target as HTMLInputElement
  ptzStore.setZoom(Number.parseFloat(target.value))
}

function handleSavePreset(): void {
  const index = ptzStore.presetList.length + 1
  const name = t('PtzPanel.defaultPresetName', { index })
  const preset = ptzStore.saveCurrentAsPreset(name, zoneStore.zones)
  zoneStore.replaceZones(preset.zones)
}

function handleApplyPreset(presetId: string): void {
  const record = ptzStore.applyPreset(presetId)
  if (record) {
    zoneStore.replaceZones(record.zones)
  }
}
</script>
