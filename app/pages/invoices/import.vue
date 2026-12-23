<script setup lang="ts">
import type { ReviewDocument } from '~/utils/importReview'
import { buildLinkedIncomeMap, suggestClient } from '~/utils/importReview'

const [{ data: clients }, { data: invoices }] = await Promise.all([
  useFetch('/api/clients'),
  useFetch('/api/invoices')
])

const documents = ref<ReviewDocument[]>([])
const fileInput = ref<HTMLInputElement | null>(null)
const extracting = computed(() => documents.value.some(document => document.status === 'extracting'))
const linkedIncomes = computed(() => buildLinkedIncomeMap(
  invoices.value ?? [],
  documents.value.flatMap(document => document.draft ? [document.draft] : [])
))

function triggerFilePicker() {
  fileInput.value?.click()
}

function extractionError(error: unknown) {
  if (error && typeof error === 'object' && 'data' in error) {
    const data = error.data as { message?: string } | undefined
    if (data?.message) {
      return data.message
    }
  }
  return error instanceof Error ? error.message : 'Could not extract fields from this document'
}

async function extractFile(file: File) {
  const document = reactive<ReviewDocument>({
    id: crypto.randomUUID(),
    file,
    previewUrl: URL.createObjectURL(file),
    status: 'extracting',
    draft: null,
    error: null,
    clientId: undefined
  })
  documents.value.push(document)

  try {
    const formData = new FormData()
    formData.append('file', file)
    const extracted = await $fetch('/api/imports/extract', { method: 'POST', body: formData })
    document.draft = extracted
    document.status = 'ready'
    if (extracted.kind !== 'junico-fee') {
      document.clientId = suggestClient(extracted.clientName, clients.value ?? [])?.id
    }
  } catch (error) {
    document.status = 'error'
    document.error = extractionError(error)
  }
}

async function onFilesSelected(event: Event) {
  const input = event.target as HTMLInputElement
  const files = [...(input.files ?? [])]
  input.value = ''
  await Promise.all(files.map(extractFile))
}

function removeDocument(id: string) {
  const index = documents.value.findIndex(document => document.id === id)
  if (index === -1) {
    return
  }
  const [removed] = documents.value.splice(index, 1)
  if (removed) {
    URL.revokeObjectURL(removed.previewUrl)
  }
}

onBeforeUnmount(() => {
  for (const document of documents.value) {
    URL.revokeObjectURL(document.previewUrl)
  }
})
</script>

<template>
  <UContainer class="py-10 w-full space-y-6">
    <div class="flex flex-wrap items-start justify-between gap-4">
      <div class="space-y-2">
        <UButton
          to="/invoices"
          icon="i-lucide-arrow-left"
          label="Invoices"
          variant="ghost"
          color="neutral"
        />
        <h1 class="text-3xl font-semibold">
          Import PDFs
        </h1>
        <p class="text-muted">
          Review extracted fields before approval. Nothing is saved during review.
        </p>
      </div>
      <div>
        <input
          ref="fileInput"
          type="file"
          multiple
          accept="application/pdf,.pdf"
          class="hidden"
          @change="onFilesSelected"
        >
        <UButton
          label="Select PDFs"
          icon="i-lucide-upload"
          :loading="extracting"
          @click="triggerFilePicker"
        />
      </div>
    </div>

    <div
      v-if="documents.length === 0"
      class="border border-dashed border-default rounded-lg p-10 text-center space-y-2"
    >
      <p class="font-medium">
        No PDFs selected
      </p>
      <p class="text-sm text-muted">
        Select one or more invoice PDFs to review. Reloading this page discards the review.
      </p>
    </div>

    <template
      v-for="document in documents"
      :key="document.id"
    >
      <UCard v-if="document.status === 'extracting'">
        <template #header>
          <div class="flex items-center justify-between gap-4">
            <h2 class="font-semibold">
              {{ document.file.name }}
            </h2>
            <div class="flex items-center gap-2">
              <UButton
                :to="document.previewUrl"
                target="_blank"
                label="Open PDF"
                icon="i-lucide-file-text"
                variant="outline"
                size="sm"
              />
              <UButton
                label="Remove"
                icon="i-lucide-x"
                color="neutral"
                variant="ghost"
                size="sm"
                @click="removeDocument(document.id)"
              />
            </div>
          </div>
        </template>
        <div class="flex items-center gap-2 text-muted">
          <UIcon
            name="i-lucide-loader-circle"
            class="animate-spin"
          />
          Extracting fields...
        </div>
      </UCard>

      <UCard v-else-if="document.status === 'error'">
        <template #header>
          <div class="flex items-center justify-between gap-4">
            <h2 class="font-semibold">
              {{ document.file.name }}
            </h2>
            <div class="flex items-center gap-2">
              <UButton
                :to="document.previewUrl"
                target="_blank"
                label="Open PDF"
                icon="i-lucide-file-text"
                variant="outline"
                size="sm"
              />
              <UButton
                label="Remove"
                icon="i-lucide-x"
                color="neutral"
                variant="ghost"
                size="sm"
                @click="removeDocument(document.id)"
              />
            </div>
          </div>
        </template>
        <UAlert
          color="error"
          title="Could not extract fields"
          :description="document.error ?? undefined"
        />
      </UCard>

      <ImportsDocumentCard
        v-else-if="document.draft"
        v-model="document.draft"
        v-model:client-id="document.clientId"
        :file-name="document.file.name"
        :preview-url="document.previewUrl"
        :clients="clients ?? []"
        :income-by-number="linkedIncomes"
        @remove="removeDocument(document.id)"
      />
    </template>
  </UContainer>
</template>
