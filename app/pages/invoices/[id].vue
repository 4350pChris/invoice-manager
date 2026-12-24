<script setup lang="ts">
definePageMeta({ title: 'Invoices' })

const route = useRoute()
const { id } = route.params
const { data: invoice, error, refresh } = await useFetch(`/api/invoices/${id}`)

const invoiceTitle = computed(() => {
  if (!invoice.value) {
    return 'Invoices'
  }
  return invoice.value.status === 'draft' ? 'Draft invoice' : `Invoice ${invoice.value.number}`
})

watchEffect(() => {
  route.meta.title = invoiceTitle.value
})
</script>

<template>
  <div class="space-y-6">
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
