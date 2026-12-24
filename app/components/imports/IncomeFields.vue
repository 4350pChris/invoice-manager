<script setup lang="ts">
import { paymentPeriodDaysSchema } from '#shared/schemas/domain'
import type { ClientRecord } from '#shared/schemas/clients'
import type { ExtractedDocument } from '#shared/schemas/imports'
import { suggestClient } from '~/utils/importReview'

type IncomeDraft = Exclude<ExtractedDocument, { kind: 'junico-fee' }>

const { clients } = defineProps<{
  clients: ClientRecord[]
}>()
const draft = defineModel<IncomeDraft>({ required: true })
const clientId = defineModel<number | undefined>('clientId')

const suggestedClient = computed(() => suggestClient(draft.value.clientName, clients))
const clientItems = computed(() => clients.map(client => ({ label: client.name, value: client.id })))

watch(suggestedClient, (client) => {
  if (client && clientId.value === undefined) {
    clientId.value = client.id
  }
})

function nullableNumber(value: number | undefined) {
  return value === undefined ? null : Math.round(value)
}

function formatHours(hours: number | null) {
  return hours === null ? '—' : String(Math.round(hours * 100) / 100)
}
</script>

<template>
  <div class="space-y-4">
    <div class="grid gap-4 sm:grid-cols-2">
      <UFormField
        name="clientName"
        label="Client name from document"
      >
        <UInput
          v-model="draft.clientName"
          class="w-full"
        />
      </UFormField>
      <UFormField
        v-if="draft.kind === 'junico-income'"
        name="clientVatId"
        label="Client VAT ID"
      >
        <UInput
          :model-value="draft.clientVatId ?? ''"
          class="w-full"
          @update:model-value="draft.clientVatId = $event || null"
        />
      </UFormField>
      <UFormField
        name="clientAddress"
        label="Client address from document"
        class="sm:col-span-2"
      >
        <UTextarea
          v-model="draft.clientAddress"
          :rows="3"
          readonly
          class="w-full"
        />
      </UFormField>
      <UFormField
        name="clientId"
        label="Client"
        class="sm:col-span-2"
      >
        <USelect
          v-model="clientId"
          :items="clientItems"
          placeholder="Select an existing client"
          class="w-full"
        />
        <p class="text-sm text-muted mt-2">
          {{ suggestedClient ? `Suggested from name: ${suggestedClient.name}` : 'Create missing PDF clients in Settings before import.' }}
        </p>
      </UFormField>
    </div>

    <div class="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
      <UFormField
        name="vatRateBasisPoints"
        label="VAT rate (%)"
      >
        <VatRateInput
          :model-value="draft.vatRateBasisPoints ?? undefined"
          @update:model-value="draft.vatRateBasisPoints = $event ?? null"
        />
      </UFormField>
      <UFormField
        name="netAmountCents"
        label="Net (€)"
      >
        <AmountInput
          :model-value="draft.netAmountCents"
          @update:model-value="draft.netAmountCents = $event ?? 0"
        />
      </UFormField>
      <UFormField
        name="vatAmountCents"
        label="VAT (€)"
      >
        <AmountInput
          :model-value="draft.vatAmountCents"
          @update:model-value="draft.vatAmountCents = $event ?? 0"
        />
      </UFormField>
      <UFormField
        name="grossAmountCents"
        label="Gross (€)"
      >
        <AmountInput
          :model-value="draft.grossAmountCents"
          @update:model-value="draft.grossAmountCents = $event ?? 0"
        />
      </UFormField>
    </div>

    <div class="grid gap-4 sm:grid-cols-2">
      <UFormField
        name="paymentPeriodDays"
        label="Payment period (days)"
      >
        <UInputNumber
          :model-value="draft.paymentPeriodDays ?? undefined"
          :min="paymentPeriodDaysSchema.minValue ?? undefined"
          class="w-full"
          @update:model-value="draft.paymentPeriodDays = nullableNumber($event)"
        />
      </UFormField>
      <UFormField
        v-if="draft.kind === 'junico-income'"
        name="paymentDueDate"
        label="Payment due date"
      >
        <UInput
          :model-value="draft.paymentDueDate ?? ''"
          type="date"
          class="w-full"
          @update:model-value="draft.paymentDueDate = $event || null"
        />
      </UFormField>
      <UFormField
        v-if="draft.kind === 'junico-income'"
        name="taxTreatmentText"
        label="Tax treatment text"
        class="sm:col-span-2"
      >
        <UTextarea
          :model-value="draft.taxTreatmentText ?? ''"
          :rows="2"
          class="w-full"
          @update:model-value="draft.taxTreatmentText = $event || null"
        />
      </UFormField>
      <p
        v-if="draft.kind === 'junico-income' && draft.lineItem"
        class="text-sm text-muted sm:col-span-2"
      >
        Line item: {{ draft.lineItem.description }}, {{ draft.lineItem.hours ?? '—' }} h ×
        {{ formatAmount(draft.lineItem.rateCents) }} = {{ formatAmount(draft.lineItem.amountCents) }}
      </p>
      <UFormField
        v-if="draft.kind === 'direct' && draft.lineItems.length"
        label="Line items"
        class="sm:col-span-2"
      >
        <p
          v-for="(item, index) in draft.lineItems"
          :key="index"
          class="text-sm text-muted"
        >
          {{ item.project }} — {{ item.description }}: {{ formatHours(item.hours) }} h ×
          {{ formatAmount(item.rateCents) }} = {{ formatAmount(item.amountCents) }}
        </p>
      </UFormField>
    </div>
  </div>
</template>
