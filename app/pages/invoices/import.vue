<script setup lang="ts">
import { extractedDocumentSchema } from '#shared/schemas/imports'
import type { ReviewDocument } from '~/utils/importReview'
import { buildLinkedIncomeMap, suggestClient } from '~/utils/importReview'

const [{ data: clients }, { data: invoices, refresh: refreshInvoices }] = await Promise.all([
  useFetch('/api/clients'),
  useFetch('/api/invoices')
])

const toast = useToast()
const documents = ref<ReviewDocument[]>([])
const selectedFiles = ref<File[] | null>([])
const approvingAll = ref(false)
const linkedIncomes = computed(() => buildLinkedIncomeMap(
  invoices.value ?? [],
  documents.value.flatMap(document => document.draft ? [document.draft] : [])
))

function isValid(document: ReviewDocument) {
  if (document.status !== 'ready' || !document.draft) {
    return false
  }
  if (document.draft.kind !== 'junico-fee' && document.clientId === undefined) {
    return false
  }
  return extractedDocumentSchema.safeParse(document.draft).success
}

const validDocuments = computed(() => documents.value.filter(isValid))

function responseError(error: unknown, fallback: string) {
  if (error && typeof error === 'object' && 'data' in error) {
    const data = error.data as { message?: string } | undefined
    if (data?.message) {
      return data.message
    }
  }
  return error instanceof Error ? error.message : fallback
}

function fileKey(file: File) {
  return `${file.name}:${file.size}:${file.lastModified}`
}

async function extractFile(file: File) {
  if (documents.value.some(document => fileKey(document.file) === fileKey(file))) {
    toast.add({
      title: 'This PDF is already in the review',
      description: file.name,
      color: 'warning'
    })
    return
  }

  const document = reactive<ReviewDocument>({
    id: crypto.randomUUID(),
    file,
    previewUrl: URL.createObjectURL(file),
    status: 'extracting',
    draft: null,
    error: null,
    clientId: undefined,
    approving: false,
    approvalError: null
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
    document.error = responseError(error, 'Could not extract fields from this document')
  }
}

async function approveDocument(document: ReviewDocument) {
  if (!document.draft) {
    return
  }
  document.approving = true
  document.approvalError = null
  try {
    const formData = new FormData()
    formData.append('file', document.file)
    formData.append('payload', JSON.stringify(document.draft.kind === 'junico-fee'
      ? document.draft
      : { ...document.draft, clientId: document.clientId }))
    await $fetch('/api/imports/approve', { method: 'POST', body: formData })
    removeDocument(document.id)
  } catch (error) {
    const message = responseError(error, 'Could not approve this document')
    document.approvalError = message
    throw new Error(message, { cause: error })
  } finally {
    document.approving = false
  }
}

const { execute: approveOne, loading: approvingOne } = useMutation(async (document: ReviewDocument) => {
  await approveDocument(document)
  await refreshInvoices()
}, {
  success: 'Document approved',
  error: 'Could not approve document'
})

const busy = computed(() => approvingOne.value || approvingAll.value)

async function approveAll() {
  if (busy.value) {
    return
  }
  const targets = [...validDocuments.value]
  if (targets.length === 0) {
    return
  }
  approvingAll.value = true
  let approvedCount = 0
  let failedCount = 0
  try {
    for (const document of targets) {
      try {
        await approveDocument(document)
        approvedCount += 1
      } catch {
        failedCount += 1
      }
    }
    await refreshInvoices()
  } finally {
    approvingAll.value = false
  }
  if (approvedCount > 0) {
    toast.add({ title: `${approvedCount} document${approvedCount === 1 ? '' : 's'} approved`, color: 'success' })
  }
  if (failedCount > 0) {
    toast.add({ title: `${failedCount} document${failedCount === 1 ? '' : 's'} could not be approved`, color: 'error' })
  }
}

watch(selectedFiles, async (files) => {
  if (!files?.length) {
    return
  }
  selectedFiles.value = []
  await Promise.all(files.map(extractFile))
})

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
    </div>
    <UFileUpload
      v-model="selectedFiles"
      multiple
      accept="application/pdf,.pdf"
      label="Select PDFs"
      description="Drop PDF files here or click to choose"
      :preview="false"
      :disabled="busy"
      class="w-full"
    />
    <div class="flex justify-end">
      <UButton
        v-if="documents.length > 0"
        label="Approve all valid"
        icon="i-lucide-check-check"
        variant="outline"
        :loading="approvingAll"
        :disabled="busy || validDocuments.length === 0"
        @click="approveAll"
      />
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
                :disabled="busy"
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
                :disabled="busy"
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
        :approving="document.approving"
        :busy="busy"
        :approval-error="document.approvalError"
        @approve="approveOne(document)"
        @remove="removeDocument(document.id)"
      />
    </template>
  </UContainer>
</template>
