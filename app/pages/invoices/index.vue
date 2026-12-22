<script setup lang="ts">
import type { InvoiceSelection } from '~~/shared/schemas/invoices'

const toast = useToast()

const [{ data: invoices, status: invoicesStatus, refresh: refreshInvoices }, { data: clients }] = await Promise.all([
  useFetch('/api/invoices'),
  useFetch('/api/clients')
])

const creatingInvoice = shallowRef(false)

async function onSubmitInvoiceCreation(selection: InvoiceSelection, close: () => void) {
  try {
    creatingInvoice.value = true
    await $fetch('/api/invoices', {
      method: 'POST',
      body: selection
    })
    toast.add({ title: 'Invoice created', color: 'success' })
    await refreshInvoices()
  } catch {
    toast.add({ title: 'Could not create invoice', color: 'error' })
  } finally {
    creatingInvoice.value = false
    close()
  }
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
