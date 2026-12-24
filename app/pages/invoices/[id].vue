<script setup lang="ts">
const { id } = useRoute().params
const { data: invoice, error, refresh } = await useFetch(`/api/invoices/${id}`)
</script>

<template>
  <div class="contents">
    <UButton
      to="/invoices"
      icon="i-lucide-arrow-left"
      label="Invoices"
      variant="ghost"
      color="neutral"
    />

    <UAlert
      v-if="error || !invoice"
      color="error"
      title="Could not load invoice"
    />
    <template v-else>
      <div class="flex items-center gap-3">
        <h1 class="text-3xl font-semibold">
          {{ invoice.status === 'draft' ? 'Draft invoice' : `Invoice ${invoice.number}` }}
        </h1>
        <InvoicesStatusBadge :status="invoice.status" />
        <InvoicesActions
          v-model="invoice"
          :refresh="refresh"
        />
      </div>
      <InvoicesDetailsCards :invoice="invoice" />
      <InvoicesProjectRows :invoice="invoice" />
    </template>
  </div>
</template>
