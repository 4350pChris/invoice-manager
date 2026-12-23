<script setup lang="ts">
import { z } from 'zod'
import type { ExtractedDocument } from '#shared/schemas/imports'
import type { LinkedIncomeInfo } from '~/utils/importReview'

type FeeDraft = Extract<ExtractedDocument, { kind: 'junico-fee' }>

const { incomeByNumber } = defineProps<{
  incomeByNumber: Map<string, LinkedIncomeInfo>
}>()
const draft = defineModel<FeeDraft>({ required: true })

const amountSchema = z.int().nonnegative()

const linkedIncome = computed(() => draft.value.relatedInvoiceNumber
  ? incomeByNumber.get(draft.value.relatedInvoiceNumber)
  : undefined)
</script>

<template>
  <div class="space-y-4">
    <div class="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
      <UFormField
        name="relatedInvoiceNumber"
        label="Related income invoice"
        class="sm:col-span-2"
      >
        <UInput
          :model-value="draft.relatedInvoiceNumber ?? ''"
          class="w-full"
          @update:model-value="draft.relatedInvoiceNumber = $event || null"
        />
      </UFormField>
      <UFormField
        name="feePercent"
        label="Fee percent (%)"
      >
        <UInputNumber
          :model-value="draft.feePercent"
          :min="0"
          class="w-full"
          @update:model-value="draft.feePercent = $event ?? draft.feePercent"
        />
      </UFormField>
      <UFormField
        name="feeBaseCents"
        label="Fee base (€)"
      >
        <ScaledIntegerInput
          :model-value="draft.feeBaseCents"
          :schema="amountSchema"
          @update:model-value="draft.feeBaseCents = $event ?? 0"
        />
      </UFormField>
      <UFormField
        name="netAmountCents"
        label="Net (€)"
      >
        <ScaledIntegerInput
          :model-value="draft.netAmountCents"
          :schema="amountSchema"
          @update:model-value="draft.netAmountCents = $event ?? 0"
        />
      </UFormField>
      <UFormField
        name="vatAmountCents"
        label="VAT (€)"
      >
        <ScaledIntegerInput
          :model-value="draft.vatAmountCents"
          :schema="amountSchema"
          @update:model-value="draft.vatAmountCents = $event ?? 0"
        />
      </UFormField>
      <UFormField
        name="grossAmountCents"
        label="Gross (€)"
      >
        <ScaledIntegerInput
          :model-value="draft.grossAmountCents"
          :schema="amountSchema"
          @update:model-value="draft.grossAmountCents = $event ?? 0"
        />
      </UFormField>
    </div>

    <UAlert
      v-if="draft.relatedInvoiceNumber && linkedIncome"
      color="neutral"
    >
      <template #title>
        {{ linkedIncome.inBatch ? 'Related invoice in this review' : 'Existing related invoice' }}: {{ linkedIncome.invoiceNumber }}
      </template>
      <template #description>
        <p>{{ linkedIncome.clientName }}</p>
        <p>
          Tax treatment:
          {{ linkedIncome.taxTreatmentText || (linkedIncome.vatRateBasisPoints ? `${linkedIncome.vatRateBasisPoints / 100}% VAT` : 'No VAT') }}
        </p>
        <p v-if="linkedIncome.vatAmountCents > 0">
          The related invoice charges VAT. The Community Fee input VAT is deductible in full.
        </p>
        <p v-else>
          The related invoice has no VAT or is VAT exempt. The Community Fee input VAT is not deductible.
        </p>
      </template>
    </UAlert>
    <UAlert
      v-else-if="draft.relatedInvoiceNumber"
      color="neutral"
      title="Related income invoice not found"
      description="The related invoice is not in existing invoices or this review. Fee linkage and input VAT deductibility stay pending."
    />
  </div>
</template>
