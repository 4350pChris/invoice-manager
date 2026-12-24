<script setup lang="ts">
import type { ExpenseRecord } from '#shared/schemas/expenses'

const { expense } = defineProps<{ expense: ExpenseRecord }>()
</script>

<template>
  <ULink
    v-if="expense.relatedInvoiceId !== null"
    :to="`/invoices/${expense.relatedInvoiceId}`"
  >
    {{ expense.relatedInvoiceNumber ?? `Invoice ${expense.relatedInvoiceId}` }}
  </ULink>
  <span v-else-if="expense.relatedInvoiceNumber">{{ expense.relatedInvoiceNumber }}</span>
  <span v-else>—</span>
</template>
