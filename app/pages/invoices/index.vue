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
  success: 'Draft saved',
  error: 'Could not save draft'
})

async function onSubmitInvoiceCreation(selection: InvoiceSelection, close: () => void) {
  await createInvoice(selection)
  close()
}
</script>

<template>
  <div class="contents">
    <div class="flex justify-between items-center">
      <h1 class="text-3xl font-semibold">
        Invoices
      </h1>
      <div class="flex items-center gap-2">
        <UButton
          to="/invoices/import"
          label="Import PDFs"
          icon="i-lucide-upload"
          color="neutral"
          variant="outline"
        />
        <InvoicesCreationModal
          :clients="clients"
          :loading="creatingInvoice"
          @submit="onSubmitInvoiceCreation"
        />
      </div>
    </div>
    <UAlert
      v-if="invoicesStatus === 'error' || !invoices"
      color="error"
      title="Could not load invoices"
    />
    <InvoicesTable
      v-else
      :invoices="invoices"
    />
  </div>
</template>
