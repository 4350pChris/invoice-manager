<script setup lang="ts">
import type { InvoiceSelection } from '~~/shared/schemas/invoices'

definePageMeta({ title: 'Invoices' })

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
  <div class="space-y-6">
    <div class="flex justify-end items-center">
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
