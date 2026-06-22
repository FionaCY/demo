<template>
  <ToolLayout :title="t('PdfEncrypt.title')">
    <div class="pdf-encrypt flex min-h-[320px] flex-col gap-6">
      <div
        class="pdf-encrypt__tabs flex flex-wrap gap-2 rounded-lg border border-[var(--color-border)] bg-[var(--color-fill-1)] p-1"
        role="tablist"
        :aria-label="t('PdfEncrypt.title')"
      >
        <button
          type="button"
          role="tab"
          class="pdf-encrypt__tab rounded-md px-4 py-2 text-sm font-medium transition-colors"
          :class="
            mode === 'encrypt'
              ? 'bg-white text-[var(--color-text)] shadow-sm'
              : 'text-[var(--color-text-secondary)] hover:text-[var(--color-text)]'
          "
          :aria-selected="mode === 'encrypt'"
          @click="handleModeChange('encrypt')"
        >
          {{ $t('PdfEncrypt.modeEncrypt') }}
        </button>
        <button
          type="button"
          role="tab"
          class="pdf-encrypt__tab rounded-md px-4 py-2 text-sm font-medium transition-colors"
          :class="
            mode === 'decrypt'
              ? 'bg-white text-[var(--color-text)] shadow-sm'
              : 'text-[var(--color-text-secondary)] hover:text-[var(--color-text)]'
          "
          :aria-selected="mode === 'decrypt'"
          @click="handleModeChange('decrypt')"
        >
          {{ $t('PdfEncrypt.modeDecrypt') }}
        </button>
      </div>

      <FileUploader accept=".pdf" :max-files="1" :multiple="false" @files-selected="handleFilesSelected" />

      <div
        v-if="isReadingFile"
        class="pdf-encrypt__status flex items-center gap-2 text-sm text-[var(--color-text-secondary)]"
        role="status"
        aria-live="polite"
      >
        <span
          class="inline-block h-5 w-5 animate-spin rounded-full border-2 border-[var(--color-border)] border-t-[var(--color-primary)]"
        />
        <span>{{ $t('PdfSplit.loadingPdf') }}</span>
      </div>

      <template v-if="pdfBuffer && !isReadingFile">
        <p class="truncate text-sm text-[var(--color-text-secondary)]" :title="fileName">
          {{ fileName }}
        </p>

        <template v-if="mode === 'encrypt'">
          <div class="flex flex-col gap-1">
            <label class="text-sm font-medium text-[var(--color-text)]" for="pdf-encrypt-open-pw">{{
              $t('PdfEncrypt.openPassword')
            }}</label>
            <input
              id="pdf-encrypt-open-pw"
              v-model="openPassword"
              type="password"
              autocomplete="new-password"
              class="rounded-md border border-[var(--color-border)] bg-white px-3 py-2 text-sm text-[var(--color-text)]"
            />
          </div>

          <div class="flex flex-col gap-1">
            <span class="text-sm font-medium text-[var(--color-text)]">{{ $t('PdfEncrypt.passwordStrength') }}</span>
            <span class="text-sm text-[var(--color-text-secondary)]">{{ strengthLabel }}</span>
            <div class="h-1.5 w-full max-w-xs overflow-hidden rounded-full bg-[var(--color-fill-2)]">
              <div
                class="h-full rounded-full transition-all"
                :class="strengthBarClass"
                :style="{ width: strengthPercent }"
              />
            </div>
          </div>

          <div class="flex flex-col gap-1">
            <label class="text-sm font-medium text-[var(--color-text)]" for="pdf-encrypt-owner-pw">{{
              $t('PdfEncrypt.ownerPassword')
            }}</label>
            <input
              id="pdf-encrypt-owner-pw"
              v-model="ownerPassword"
              type="password"
              autocomplete="new-password"
              class="rounded-md border border-[var(--color-border)] bg-white px-3 py-2 text-sm text-[var(--color-text)]"
            />
            <p class="text-xs text-[var(--color-text-secondary)]">{{ $t('PdfEncrypt.ownerPasswordHint') }}</p>
          </div>

          <fieldset class="m-0 flex flex-col gap-3 border-0 p-0">
            <legend class="mb-1 text-sm font-medium text-[var(--color-text)]">{{ $t('PdfEncrypt.permissions') }}</legend>
            <label class="flex cursor-pointer items-center gap-2 text-sm text-[var(--color-text)]">
              <input v-model="allowPrinting" type="checkbox" class="rounded border-[var(--color-border)]" />
              {{ $t('PdfEncrypt.allowPrinting') }}
            </label>
            <label class="flex cursor-pointer items-center gap-2 text-sm text-[var(--color-text)]">
              <input v-model="allowCopying" type="checkbox" class="rounded border-[var(--color-border)]" />
              {{ $t('PdfEncrypt.allowCopying') }}
            </label>
            <label class="flex cursor-pointer items-center gap-2 text-sm text-[var(--color-text)]">
              <input v-model="allowModifying" type="checkbox" class="rounded border-[var(--color-border)]" />
              {{ $t('PdfEncrypt.allowModifying') }}
            </label>
          </fieldset>

          <button
            type="button"
            class="rounded-md bg-[var(--color-primary)] px-4 py-2 text-sm font-medium text-white hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-50"
            :disabled="isBusy"
            @click="handleEncrypt"
          >
            {{ isBusy ? $t('PdfEncrypt.encrypting') : $t('PdfEncrypt.encryptButton') }}
          </button>
        </template>

        <template v-else>
          <div class="flex flex-col gap-1">
            <label class="text-sm font-medium text-[var(--color-text)]" for="pdf-encrypt-decrypt-pw">{{
              $t('PdfEncrypt.decryptPassword')
            }}</label>
            <input
              id="pdf-encrypt-decrypt-pw"
              v-model="decryptPassword"
              type="password"
              autocomplete="current-password"
              class="rounded-md border border-[var(--color-border)] bg-white px-3 py-2 text-sm text-[var(--color-text)]"
            />
          </div>

          <div class="flex flex-col gap-1">
            <span class="text-sm font-medium text-[var(--color-text)]">{{ $t('PdfEncrypt.passwordStrength') }}</span>
            <span class="text-sm text-[var(--color-text-secondary)]">{{ decryptStrengthLabel }}</span>
            <div class="h-1.5 w-full max-w-xs overflow-hidden rounded-full bg-[var(--color-fill-2)]">
              <div
                class="h-full rounded-full transition-all"
                :class="decryptStrengthBarClass"
                :style="{ width: decryptStrengthPercent }"
              />
            </div>
          </div>

          <button
            type="button"
            class="rounded-md bg-[var(--color-primary)] px-4 py-2 text-sm font-medium text-white hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-50"
            :disabled="isBusy"
            @click="handleDecrypt"
          >
            {{ isBusy ? $t('PdfEncrypt.decrypting') : $t('PdfEncrypt.decryptButton') }}
          </button>
        </template>

        <p v-if="errorMessage" class="text-sm text-[var(--color-danger)]">{{ errorMessage }}</p>
      </template>
    </div>
  </ToolLayout>
</template>

<script setup lang="ts">
import { computed, ref } from 'vue'
import { useI18n } from 'vue-i18n'
import { FileUploader } from '@/components/file-uploader'
import { ToolLayout } from '@/components/tool-layout'
import { useFileDownload } from '@/hooks/useFileDownload'
import { decryptPdf, encryptPdf } from '@/utils/pdfEncrypt'

type ToolMode = 'encrypt' | 'decrypt'

type StrengthLevel = 'weak' | 'medium' | 'strong'

const { t } = useI18n()
const { downloadBlob } = useFileDownload()

const mode = ref<ToolMode>('encrypt')
const pdfBuffer = ref<ArrayBuffer | null>(null)
const fileName = ref('')
const isReadingFile = ref(false)
const isBusy = ref(false)
const errorMessage = ref('')

const openPassword = ref('')
const ownerPassword = ref('')
const decryptPassword = ref('')

const allowPrinting = ref(true)
const allowCopying = ref(true)
const allowModifying = ref(true)

function countCharCategories(password: string): number {
  let categories = 0
  if (/[a-z]/.test(password)) {
    categories += 1
  }
  if (/[A-Z]/.test(password)) {
    categories += 1
  }
  if (/\d/.test(password)) {
    categories += 1
  }
  if (/[^a-zA-Z0-9]/.test(password)) {
    categories += 1
  }
  return categories
}

function evaluatePasswordStrength(password: string): StrengthLevel {
  const length = password.length
  const categories = countCharCategories(password)

  if (length < 6) {
    return 'weak'
  }
  if (length >= 12 && categories >= 3) {
    return 'strong'
  }
  if (length >= 8 && categories >= 2) {
    return 'medium'
  }
  if (length >= 6 && categories >= 2) {
    return 'medium'
  }
  return 'weak'
}

const decryptStrengthLabel = computed(() => strengthLabelFor(decryptPassword.value))
const decryptStrengthBarClass = computed(() => strengthBarClassFor(decryptPassword.value))
const decryptStrengthPercent = computed(() => strengthPercentFor(decryptPassword.value))

const strengthLabel = computed(() => strengthLabelFor(openPassword.value))
const strengthBarClass = computed(() => strengthBarClassFor(openPassword.value))
const strengthPercent = computed(() => strengthPercentFor(openPassword.value))

function strengthLabelFor(password: string): string {
  const level = evaluatePasswordStrength(password)
  if (level === 'strong') {
    return t('PdfEncrypt.strengthStrong')
  }
  if (level === 'medium') {
    return t('PdfEncrypt.strengthMedium')
  }
  return t('PdfEncrypt.strengthWeak')
}

function strengthBarClassFor(password: string): string {
  const level = evaluatePasswordStrength(password)
  if (level === 'strong') {
    return 'bg-[var(--color-success-6)]'
  }
  if (level === 'medium') {
    return 'bg-[var(--color-warning-6)]'
  }
  return 'bg-[var(--color-danger-6)]'
}

function strengthPercentFor(password: string): string {
  const level = evaluatePasswordStrength(password)
  if (level === 'strong') {
    return '100%'
  }
  if (level === 'medium') {
    return '66%'
  }
  return '33%'
}

function handleModeChange(next: ToolMode): void {
  mode.value = next
  errorMessage.value = ''
}

function buildOutputBaseName(): string {
  const base = fileName.value.replace(/\.pdf$/i, '') || 'document'
  return base
}

async function handleFilesSelected(files: File[]): Promise<void> {
  const file = files[0]
  if (!file) {
    return
  }
  errorMessage.value = ''
  isReadingFile.value = true
  pdfBuffer.value = null
  fileName.value = file.name
  try {
    pdfBuffer.value = await file.arrayBuffer()
  } catch (err) {
    console.error(err)
    errorMessage.value = t('GlobalStatus.error')
    fileName.value = ''
  } finally {
    isReadingFile.value = false
  }
}

async function handleEncrypt(): Promise<void> {
  const buffer = pdfBuffer.value
  if (!buffer) {
    return
  }
  const userPw = openPassword.value.trim()
  if (!userPw) {
    errorMessage.value = t('PdfEncrypt.passwordRequired')
    return
  }
  errorMessage.value = ''
  isBusy.value = true
  try {
    const bytes = await encryptPdf(buffer, {
      userPassword: userPw,
      ownerPassword: ownerPassword.value.trim() || undefined,
      permissions: {
        printing: allowPrinting.value,
        copying: allowCopying.value,
        modifying: allowModifying.value,
      },
    })
    const base = buildOutputBaseName()
    downloadBlob(new Blob([bytes], { type: 'application/pdf' }), `${base}-encrypted.pdf`)
  } catch (err) {
    console.error(err)
    errorMessage.value = t('GlobalStatus.error')
  } finally {
    isBusy.value = false
  }
}

async function handleDecrypt(): Promise<void> {
  const buffer = pdfBuffer.value
  if (!buffer) {
    return
  }
  const pw = decryptPassword.value
  if (!pw) {
    errorMessage.value = t('PdfEncrypt.passwordRequired')
    return
  }
  errorMessage.value = ''
  isBusy.value = true
  try {
    const bytes = await decryptPdf(buffer, pw)
    const base = buildOutputBaseName()
    downloadBlob(new Blob([bytes], { type: 'application/pdf' }), `${base}-decrypted.pdf`)
  } catch (err) {
    console.error(err)
    errorMessage.value = t('PdfEncrypt.decryptFailed')
  } finally {
    isBusy.value = false
  }
}
</script>
