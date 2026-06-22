<script setup lang="ts">
import { useRouter } from 'vue-router'
import { IMAGE_LAB_CATEGORIES } from '@/utils/image-lab/idPhotoConfig'

const router = useRouter()

function handleOpenCategory(routeName?: string): void {
  if (!routeName) {
    return
  }
  void router.push({ name: routeName })
}
</script>

<template>
  <div class="image-lab-home mx-auto max-w-[1200px] px-6 py-8">
    <header class="image-lab-home__header">
      <p class="image-lab-home__eyebrow">Image Lab</p>
      <h1 class="image-lab-home__title">图片处理中心</h1>
      <p class="image-lab-home__subtitle">
        面向 NAS 相册扩展的本地图片处理套件，优先使用浏览器端 WASM、Canvas 和后续 WebGPU 能力。
      </p>
    </header>

    <section class="image-lab-home__grid" aria-label="图片处理分类">
      <button
        v-for="category in IMAGE_LAB_CATEGORIES"
        :key="category.id"
        type="button"
        class="category-card"
        :class="{ 'category-card--disabled': category.status === 'planned' }"
        :disabled="category.status === 'planned'"
        @click="handleOpenCategory(category.routeName)"
      >
        <span class="category-card__status">
          {{ category.status === 'ready' ? '已可用' : '规划中' }}
        </span>
        <h2 class="category-card__title">{{ category.title }}</h2>
        <p class="category-card__desc">{{ category.description }}</p>
        <p class="category-card__tech">{{ category.technology }}</p>
      </button>
    </section>
  </div>
</template>

<style scoped>
.image-lab-home__header {
  margin-bottom: 1.75rem;
}

.image-lab-home__eyebrow {
  margin: 0 0 0.5rem;
  color: var(--color-primary);
  font-size: 0.8125rem;
  font-weight: 700;
  letter-spacing: 0;
  text-transform: uppercase;
}

.image-lab-home__title {
  margin: 0;
  font-size: 2rem;
  font-weight: 750;
}

.image-lab-home__subtitle {
  max-width: 760px;
  margin: 0.75rem 0 0;
  color: var(--color-text-secondary);
  line-height: 1.7;
}

.image-lab-home__grid {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(240px, 1fr));
  gap: 1rem;
}

.category-card {
  min-height: 210px;
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  border: 1px solid var(--color-border);
  border-radius: var(--radius-md);
  background: var(--color-card-bg);
  padding: 1.25rem;
  text-align: left;
  transition: box-shadow 0.2s ease, transform 0.2s ease, border-color 0.2s ease;
}

.category-card:not(:disabled) {
  cursor: pointer;
}

.category-card:not(:disabled):hover {
  border-color: color-mix(in srgb, var(--color-primary) 40%, var(--color-border));
  box-shadow: var(--shadow-card-hover);
  transform: translateY(-2px);
}

.category-card--disabled {
  cursor: not-allowed;
  opacity: 0.72;
}

.category-card__status {
  border-radius: 999px;
  background: color-mix(in srgb, var(--color-primary) 12%, transparent);
  color: var(--color-primary);
  padding: 0.25rem 0.625rem;
  font-size: 0.75rem;
  font-weight: 700;
}

.category-card__title {
  margin: 1rem 0 0.5rem;
  font-size: 1.2rem;
}

.category-card__desc {
  margin: 0;
  color: var(--color-text-secondary);
  line-height: 1.6;
}

.category-card__tech {
  margin: auto 0 0;
  color: #334155;
  font-size: 0.8125rem;
  line-height: 1.5;
}
</style>
