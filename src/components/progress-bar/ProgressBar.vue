<script setup lang="ts">
import { computed } from 'vue'

type ProgressStatus = 'idle' | 'processing' | 'done' | 'error'

interface ProgressBarProps {
  /** Current progress count */
  current?: number
  /** Total items count */
  total?: number
  /** Current status */
  status?: ProgressStatus
}

const props = withDefaults(defineProps<ProgressBarProps>(), {
  current: 0,
  total: 0,
  status: 'idle',
})

const percentage = computed(() => {
  if (props.total === 0) {
    return 0
  }
  return Math.round((props.current / props.total) * 100)
})

const barClass = computed(() => {
  const base = 'progress-bar__fill'
  if (props.status === 'error') {
    return `${base} progress-bar__fill--error`
  }
  if (props.status === 'done') {
    return `${base} progress-bar__fill--done`
  }
  return base
})
</script>

<template>
  <div v-if="status !== 'idle'" class="progress-bar flex items-center gap-3">
    <div class="progress-bar__track flex-1 overflow-hidden rounded-sm">
      <div :class="barClass" :style="{ width: `${percentage}%` }" />
    </div>
    <span class="progress-bar__text whitespace-nowrap text-xs">
      {{ $t('ProgressBar.progress', { current, total }) }} ·
      {{ $t('ProgressBar.percentage', { percent: percentage }) }}
    </span>
  </div>
</template>

<style scoped>
.progress-bar__track {
  height: 6px;
  background: var(--color-border);
}

.progress-bar__fill {
  height: 100%;
  background: var(--color-primary);
  border-radius: 3px;
  transition: width 0.3s ease;
}

.progress-bar__fill--done {
  background: var(--color-success);
}

.progress-bar__fill--error {
  background: var(--color-danger);
}

.progress-bar__text {
  color: var(--color-text-secondary);
}
</style>
