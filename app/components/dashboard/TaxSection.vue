<script setup lang="ts">
import type { DashboardResponse } from '#shared/schemas/dashboard'

const { tax } = defineProps<{
  tax: DashboardResponse['tax']
}>()
</script>

<template>
  <UCard
    title="Tax"
    description="VAT overview from recorded invoices and linked expenses."
  >
    <div class="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
      <div>
        <p class="text-sm text-muted">
          Output VAT
        </p>
        <p class="text-xl font-semibold mt-1">
          {{ formatAmount(tax.outputVatCents) }}
        </p>
      </div>
      <div>
        <p class="text-sm text-muted">
          Deductible input VAT
        </p>
        <p class="text-xl font-semibold mt-1">
          {{ formatAmount(tax.deductibleInputVatCents) }}
        </p>
      </div>
      <div>
        <p class="text-sm text-muted">
          Non-deductible input VAT
        </p>
        <p class="text-xl font-semibold mt-1">
          {{ formatAmount(tax.nonDeductibleInputVatCents) }}
        </p>
      </div>
      <div>
        <p class="text-sm text-muted">
          Pending input VAT
        </p>
        <p class="text-xl font-semibold mt-1">
          {{ formatAmount(tax.pendingInputVatCents) }}
        </p>
        <p
          v-if="tax.pendingFeeCount > 0"
          class="text-sm text-muted mt-1"
        >
          {{ tax.pendingFeeCount }} {{ tax.pendingFeeCount === 1 ? 'fee' : 'fees' }} without a linked invoice
        </p>
      </div>
    </div>
  </UCard>
</template>
