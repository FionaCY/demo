<template>
  <div class="motion-panel flex flex-col gap-4 rounded-lg border border-[var(--color-border)] bg-[var(--color-card-bg)] p-4">
    <h3 class="text-sm font-medium text-[var(--color-text)]">
      运动检测
    </h3>

    <div class="flex items-center justify-between">
      <button
        type="button"
        class="rounded-md px-3 py-1.5 text-sm font-medium text-white"
        :class="motionStore.isEnabled ? 'bg-[var(--color-danger)]' : 'bg-[var(--color-primary)]'"
        :disabled="!canToggle"
        @click="handleToggle"
      >
        {{ motionStore.isEnabled ? '停止检测' : '启用检测' }}
      </button>
      <span
        v-if="motionStore.isEnabled"
        class="flex items-center gap-1.5 text-sm"
        :class="motionStore.isMotionActive ? 'text-[var(--color-danger)]' : 'text-[var(--color-success)]'"
      >
        <span
          class="inline-block h-2 w-2 rounded-full"
          :class="motionStore.isMotionActive ? 'bg-[var(--color-danger)] animate-pulse' : 'bg-[var(--color-success)]'"
        />
        {{ motionStore.isMotionActive ? '检测到运动' : '无运动' }}
      </span>
    </div>

    <div class="flex flex-col gap-1">
      <label class="text-xs font-medium text-[var(--color-text-secondary)]">
        灵敏度
      </label>
      <div class="flex gap-2">
        <button
          v-for="level in sensitivityLevels"
          :key="level.value"
          type="button"
          class="rounded-md border px-3 py-1 text-xs transition-colors"
          :class="
            motionStore.sensitivity === level.value
              ? 'border-[var(--color-primary)] bg-[var(--color-primary-1)] text-[var(--color-primary)]'
              : 'border-[var(--color-border)] bg-white text-[var(--color-text-secondary)] hover:bg-[var(--color-fill-2)]'
          "
          @click="motionStore.sensitivity = level.value"
        >
          {{ level.label }}
        </button>
      </div>
    </div>

    <div
      v-if="motionStore.isEnabled"
      class="flex flex-col gap-1 text-xs text-[var(--color-text-secondary)]"
    >
      <div class="flex justify-between">
        <span>运动强度</span>
        <span class="tabular-nums">{{ scoreDisplay }}</span>
      </div>
      <div class="h-1.5 overflow-hidden rounded-full bg-[var(--color-fill-2)]">
        <div
          class="h-full rounded-full transition-all"
          :class="motionStore.isMotionActive ? 'bg-[var(--color-danger)]' : 'bg-[var(--color-success)]'"
          :style="{ width: scoreBarWidth }"
        />
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed } from 'vue'
import { useMotionDetectionStore } from '@/stores/useMotionDetectionStore'
import type { MotionSensitivity } from '@/types/surveillance'

interface MotionPanelProps {
  /** Whether a video element is available to capture frames from */
  canToggle?: boolean
}

withDefaults(defineProps<MotionPanelProps>(), {
  canToggle: false,
})

const emit = defineEmits<{
  toggle: [enabled: boolean]
}>()

const motionStore = useMotionDetectionStore()

const sensitivityLevels = computed<Array<{ value: MotionSensitivity; label: string }>>(() => [
  { value: 'low', label: '低' },
  { value: 'medium', label: '中' },
  { value: 'high', label: '高' },
])

const scoreDisplay = computed(() => `${Math.round(motionStore.globalScore * 100)}%`)
const scoreBarWidth = computed(() => `${String(Math.min(motionStore.globalScore * 100, 100))}%`)

function handleToggle(): void {
  emit('toggle', !motionStore.isEnabled)
}
</script>
