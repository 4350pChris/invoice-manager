<script setup lang="ts">
import type { InvoiceSelection } from '~~/shared/schemas/invoices'

const [{ data: invoices, status: invoicesStatus, refresh: refreshInvoices }, { data: clients }] = await Promise.all([
  useFetch('/api/invoices'),
  useFetch('/api/clients')
])

const { execute: createInvoice, loading: creatingInvoice } = useMutation(async (selection: InvoiceSelection) => {
  await $fetch('/api/invoices', { method: 'POST', body: selection })
  await refreshInvoices()
}, {
  success: 'Invoice created',
  error: 'Could not create invoice'
})

async function onSubmitInvoiceCreation(selection: InvoiceSelection, close: () => void) {
  await createInvoice(selection)
  close()
}
</script>

<template>
  <UContainer class="py-10 w-full h-full">
    <div class="flex justify-between items-center">
      <h1 class="text-3xl font-semibold mb-6">
        Invoices
      </h1>
      <InvoicesCreationModal
        :clients="clients"
        :loading="creatingInvoice"
        @submit="onSubmitInvoiceCreation"
      />
    </div>
    <ULazyAlert
      v-if="invoicesStatus === 'error' || !invoices"
      color="error"
      title="Could not load invoices"
    />
    <InvoicesTable
      v-else
      :invoices="invoices"
    />
  </UContainer>
</template>
