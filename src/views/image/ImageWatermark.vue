<script setup lang="ts">
import { reactive } from 'vue'
import { useI18n } from 'vue-i18n'
import { ToolLayout } from '@/components/tool-layout'
import { FileUploader } from '@/components/file-uploader'
import { ProgressBar } from '@/components/progress-bar'
import { ImageToolResultList } from '@/components/image-tool-result-list'
import { useImageWatermark } from '@/hooks/useImageWatermark'

const { t } = useI18n()

const wm = reactive(useImageWatermark())
</script>

<template>
  <ToolLayout :title="t('ImageWatermark.title')">
    <div class="watermark">
      <FileUploader
        v-if="!wm.hasFiles"
        accept="image/*"
        @files-selected="wm.handleFilesSelected"
      />

      <template v-else>
        <div class="watermark__settings">
          <div class="watermark__field">
            <div class="watermark__toggle-group">
              <button
                type="button"
                class="watermark__toggle"
                :class="{ 'watermark__toggle--active': wm.watermarkMode === 'text' }"
                :disabled="wm.isProcessing"
                @click="wm.watermarkMode = 'text'"
              >
                {{ t('ImageWatermark.textMode') }}
              </button>
              <button
                type="button"
                class="watermark__toggle"
                :class="{ 'watermark__toggle--active': wm.watermarkMode === 'image' }"
                :disabled="wm.isProcessing"
                @click="wm.watermarkMode = 'image'"
              >
                {{ t('ImageWatermark.imageMode') }}
              </button>
            </div>
          </div>

          <template v-if="wm.watermarkMode === 'text'">
            <label class="watermark__label">{{ t('ImageWatermark.text') }}</label>
            <input v-model="wm.textContent" type="text" class="watermark__input" :disabled="wm.isProcessing" />
            <label class="watermark__label">{{ t('ImageWatermark.fontSize') }}: {{ wm.fontSize }}</label>
            <input v-model.number="wm.fontSize" type="range" min="12" max="72" class="watermark__slider" :disabled="wm.isProcessing" />
            <label class="watermark__label">{{ t('ImageWatermark.fontColor') }}</label>
            <input v-model="wm.fontColor" type="color" class="watermark__color" :disabled="wm.isProcessing" />
            <label class="watermark__label">{{ t('ImageWatermark.opacity') }}: {{ wm.textOpacity }}%</label>
            <input v-model.number="wm.textOpacity" type="range" min="0" max="100" class="watermark__slider" :disabled="wm.isProcessing" />
            <label class="watermark__label">{{ t('ImageWatermark.rotation') }}: {{ wm.rotationDeg }}°</label>
            <input v-model.number="wm.rotationDeg" type="range" min="-180" max="180" class="watermark__slider" :disabled="wm.isProcessing" />
          </template>

          <template v-else>
            <input
              :id="wm.WATERMARK_LOGO_INPUT_ID"
              type="file"
              accept="image/*"
              class="watermark__logo-input"
              @change="wm.handleLogoChange"
            />
            <button type="button" class="watermark__btn" :disabled="wm.isProcessing" @click="wm.handlePickLogo">
              {{ t('ImageWatermark.uploadLogo') }}
            </button>
            <label class="watermark__label">{{ t('ImageWatermark.logoSize') }}: {{ wm.logoScalePercent }}%</label>
            <input v-model.number="wm.logoScalePercent" type="range" min="10" max="200" class="watermark__slider" :disabled="wm.isProcessing" />
            <label class="watermark__label">{{ t('ImageWatermark.opacity') }}: {{ wm.imageOpacity }}%</label>
            <input v-model.number="wm.imageOpacity" type="range" min="0" max="100" class="watermark__slider" :disabled="wm.isProcessing" />
          </template>

          <div class="watermark__field">
            <span class="watermark__label">{{ t('ImageWatermark.position') }}</span>
            <div class="watermark__grid">
              <button
                v-for="pos in wm.POSITIONS"
                :key="pos"
                type="button"
                class="watermark__pos-btn"
                :class="{ 'watermark__pos-btn--active': wm.placement === pos }"
                :disabled="wm.isProcessing"
                @click="wm.placement = pos"
              >
                {{ wm.getPositionLabel(pos) }}
              </button>
            </div>
          </div>

          <div v-if="wm.previewUrl" class="watermark__preview">
            <span class="watermark__label">{{ t('ImageWatermark.preview') }}</span>
            <img :src="wm.previewUrl" alt="" class="watermark__preview-img" />
          </div>

          <div class="watermark__actions">
            <button
              class="watermark__btn watermark__btn--primary"
              type="button"
              :disabled="wm.isProcessing || (wm.watermarkMode === 'text' && !wm.textContent.trim()) || (wm.watermarkMode === 'image' && !wm.logoBlob)"
              @click="wm.handleApply"
            >
              {{ wm.isProcessing ? t('GlobalActions.processing') : t('ImageWatermark.apply') }}
            </button>
            <button class="watermark__btn" type="button" @click="wm.handleReset">{{ t('GlobalActions.reset') }}</button>
          </div>
        </div>

        <ProgressBar :current="wm.currentIndex + 1" :total="wm.totalCount" :status="wm.status" />

        <ImageToolResultList :files="wm.selectedFiles" :results="wm.results" @download="wm.handleDownloadSingle" />

        <div v-if="wm.isDone && wm.successCount > 1" class="watermark__batch-download">
          <button class="watermark__btn watermark__btn--primary" type="button" @click="wm.handleDownloadAll">
            {{ t('ImageWatermark.downloadAll') }}
          </button>
        </div>
      </template>
    </div>
  </ToolLayout>
</template>

<style scoped>
.watermark,
.watermark__settings,
.watermark__preview {
  display: flex;
  flex-direction: column;
  gap: 1rem;
}

.watermark__settings {
  gap: 0.75rem;
}

.watermark__preview {
  gap: 0.5rem;
}

.watermark__field {
  display: flex;
  flex-direction: column;
  gap: 0.5rem;
}

.watermark__label {
  font-size: 0.875rem;
  font-weight: 500;
  color: var(--color-text-secondary);
}

.watermark__input {
  padding: 0.5rem 0.75rem;
  border: 1px solid var(--color-border);
  border-radius: var(--radius-sm);
  max-width: 24rem;
}

.watermark__slider {
  max-width: 20rem;
  width: 100%;
}

.watermark__color {
  width: 3rem;
  height: 2rem;
  padding: 0;
  border: none;
  background: transparent;
  cursor: pointer;
}

.watermark__toggle-group,
.watermark__actions {
  display: flex;
  flex-wrap: wrap;
  gap: 0.5rem;
}

.watermark__actions {
  gap: 0.75rem;
}

.watermark__toggle {
  padding: 0.5rem 1rem;
  border: 1px solid var(--color-border);
  border-radius: var(--radius-md);
  background: var(--color-card-bg);
  cursor: pointer;
  font-weight: 500;
}

.watermark__toggle--active {
  border-color: var(--color-primary);
  background: var(--color-primary);
  color: white;
}

.watermark__grid {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 0.35rem;
  max-width: 22rem;
}

.watermark__pos-btn {
  padding: 0.35rem;
  font-size: 0.75rem;
  border: 1px solid var(--color-border);
  border-radius: var(--radius-sm);
  background: var(--color-bg);
  cursor: pointer;
}

.watermark__pos-btn--active {
  border-color: var(--color-primary);
  color: var(--color-primary);
  font-weight: 600;
}

.watermark__preview-img {
  max-width: 100%;
  max-height: 280px;
  object-fit: contain;
  border: 1px solid var(--color-border);
  border-radius: var(--radius-md);
  background: var(--color-bg);
}

.watermark__logo-input {
  display: none;
}

.watermark__btn {
  padding: 0.5rem 1.25rem;
  border: 1px solid var(--color-border);
  border-radius: var(--radius-md);
  background: var(--color-card-bg);
  cursor: pointer;
  font-weight: 500;
}

.watermark__btn--primary {
  background: var(--color-primary);
  color: white;
  border-color: var(--color-primary);
}

.watermark__btn:disabled {
  opacity: 0.5;
  cursor: not-allowed;
}

.watermark__batch-download {
  margin-top: 1.5rem;
  text-align: center;
}
</style>
