<script setup lang="ts">
import type { ClientRecord } from '#shared/schemas/clients'
import { extractedDocumentSchema, type ExtractedDocument } from '#shared/schemas/imports'
import type { LinkedIncomeInfo } from '~/utils/importReview'

const { fileName, previewUrl, clients, incomeByNumber, approving, busy, approvalError } = defineProps<{
  fileName: string
  previewUrl: string
  clients: ClientRecord[]
  incomeByNumber: Map<string, LinkedIncomeInfo>
  approving: boolean
  busy: boolean
  approvalError: string | null
}>()
const emit = defineEmits<{ remove: [], approve: [] }>()
const draft = defineModel<ExtractedDocument>({ required: true })
const clientId = defineModel<number | undefined>('clientId')

const kindLabels = {
  'direct': 'Direct invoice',
  'junico-income': 'Junico client invoice',
  'junico-fee': 'Junico Community Fee'
}

const kindLabel = computed(() => kindLabels[draft.value.kind])

function validateForm() {
  if (draft.value.kind !== 'junico-fee' && clientId.value === undefined) {
    return [{ name: 'clientId', message: 'Select an existing client' }]
  }
  return []
}
</script>

<template>
  <UCard>
    <template #header>
      <div class="flex items-center justify-between gap-4">
        <div>
          <h2 class="font-semibold">
            {{ fileName }}
          </h2>
          <p class="text-sm text-muted">
            {{ kindLabel }}
          </p>
        </div>
        <div class="flex items-center gap-2">
          <UButton
            :to="previewUrl"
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
            @click="emit('remove')"
          />
        </div>
      </div>
    </template>

    <UAlert
      v-if="approvalError"
      color="error"
      title="Approval failed"
      :description="approvalError"
      class="mb-4"
    />

    <UForm
      :state="draft"
      :schema="extractedDocumentSchema"
      :validate="validateForm"
      class="space-y-4"
      @submit="emit('approve')"
    >
      <div class="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <UFormField
          name="invoiceNumber"
          label="Invoice number"
          class="sm:col-span-2"
        >
          <UInput
            v-model="draft.invoiceNumber"
            class="w-full"
          />
        </UFormField>
        <UFormField
          name="issueDate"
          label="Issue date"
        >
          <UInput
            v-model="draft.issueDate"
            type="date"
            class="w-full"
          />
        </UFormField>
        <BillingPeriodInput
          :month="draft.month"
          :year="draft.year"
          @update:month="draft.month = $event ?? draft.month"
          @update:year="draft.year = $event ?? draft.year"
        />
      </div>

      <ImportsIncomeFields
        v-if="draft.kind !== 'junico-fee'"
        v-model="draft"
        v-model:client-id="clientId"
        :clients="clients"
      />
      <ImportsFeeFields
        v-else
        v-model="draft"
        :income-by-number="incomeByNumber"
      />

      <div class="flex justify-end">
        <UButton
          type="submit"
          label="Approve"
          icon="i-lucide-check"
          :loading="approving"
          :disabled="busy"
        />
      </div>
    </UForm>
  </UCard>
</template>
