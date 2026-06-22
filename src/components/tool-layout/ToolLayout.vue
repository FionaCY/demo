<script setup lang="ts">
import { useRouter } from 'vue-router'

interface ToolLayoutProps {
  /** Tool page title (i18n key already resolved) */
  title: string
}

defineProps<ToolLayoutProps>()

const router = useRouter()

function handleBack() {
  void router.push({ name: 'home' })
}
</script>

<template>
  <div class="tool-layout mx-auto max-w-[1200px] p-6">
    <header class="tool-layout__header mb-6 flex items-center gap-4">
      <button
        type="button"
        class="tool-layout__back flex cursor-pointer items-center gap-1 rounded-[var(--radius-sm)] border-0 bg-transparent px-2 py-1 text-sm text-[var(--color-primary)]"
        @click="handleBack"
      >
        <svg
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          stroke-width="2"
          width="20"
          height="20"
          aria-hidden="true"
        >
          <polyline points="15 18 9 12 15 6" />
        </svg>
        {{ $t('AppHeader.home') }}
      </button>
      <h1 class="tool-layout__title m-0 text-2xl font-semibold">
        {{ title }}
      </h1>
    </header>
    <main class="tool-layout__content rounded-[var(--radius-lg)] p-6">
      <slot />
    </main>
  </div>
</template>

<style scoped>
.tool-layout__content {
  background: var(--color-card-bg);
  box-shadow: var(--shadow-card);
}

.tool-layout__back:hover {
  background-color: color-mix(in srgb, var(--color-primary) 10%, transparent);
}
</style>
