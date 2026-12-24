<script setup lang="ts">
import type { InvoiceRecord, InvoiceSelection } from '#shared/schemas/invoices'

const { refresh } = defineProps<{ refresh: () => Promise<void> }>()
const invoice = defineModel<InvoiceRecord>({ required: true })
const { id } = invoice.value

const { execute: finalizeInvoice, loading: isFinalizing } = useMutation(async () => {
  invoice.value = await $fetch(`/api/invoices/${id}/finalize`, { method: 'POST' })
}, {
  success: 'Invoice finalized',
  error: async () => {
    await refresh()
    return invoice.value?.status === 'finalized' ? 'Could not generate PDF' : 'Could not finalize invoice'
  }
})

const { execute: regenerateInvoice, loading: isRegenerating } = useMutation(async (selection: InvoiceSelection) => {
  invoice.value = await $fetch('/api/invoices', { method: 'POST', body: selection })
}, {
  success: 'Draft regenerated',
  error: 'Could not regenerate draft'
})

const { execute: deleteInvoice, loading: isDeleting } = useMutation(async () => {
  await $fetch(`/api/invoices/${id}`, { method: 'DELETE' })
  await navigateTo('/invoices')
}, {
  success: 'Invoice deleted',
  error: 'Could not delete invoice'
})
</script>

<template>
  <UModal
    v-if="invoice.source === 'solidtime'"
    title="Invoice preview"
    fullscreen
  >
    <UButton
      label="Preview"
      icon="i-lucide-eye"
      variant="outline"
      class="ml-auto"
      :disabled="isFinalizing || isRegenerating"
    />
    <template #body>
      <div class="overflow-x-auto space-y-4">
        <InvoicesDocument
          :invoice="invoice"
          class="mx-auto"
        />
        <InvoicesWorkReport
          :invoice="invoice"
          class="mx-auto"
        />
      </div>
    </template>
  </UModal>
  <UButton
    v-if="invoice.documentId !== null"
    :to="`/api/invoices/${id}/pdf`"
    target="_blank"
    label="PDF"
    icon="i-lucide-file-text"
  />
  <InvoicesSendModal
    v-if="invoice.source === 'solidtime' && invoice.status === 'finalized' && invoice.documentId !== null"
    :invoice="invoice"
    @sent="invoice = $event"
  />
  <InvoicesPaymentModal
    v-if="invoice.status === 'sent'"
    :invoice="invoice"
    @paid="invoice = $event"
  />
  <UButton
    v-if="invoice.source === 'solidtime' && (invoice.status === 'draft' || (invoice.status === 'finalized' && invoice.documentId === null))"
    :label="invoice.status === 'draft' ? 'Finalize invoice' : 'Generate PDF'"
    :loading="isFinalizing"
    :disabled="isDeleting || isRegenerating"
    @click="finalizeInvoice"
  />
  <UButton
    v-if="invoice.status === 'draft'"
    label="Regenerate"
    icon="i-lucide-refresh-cw"
    variant="outline"
    :loading="isRegenerating"
    :disabled="isFinalizing || isDeleting"
    @click="regenerateInvoice({ clientId: invoice.clientId, year: invoice.year, month: invoice.month })"
  />
  <UModal
    :title="invoice.status === 'draft' ? 'Delete draft?' : 'Delete invoice?'"
    :description="invoice.status === 'draft'
      ? 'The draft and its work entries will be deleted.'
      : 'The invoice, its billable rows and its emails will be deleted. Its invoice number becomes available for re-import.'"
    :ui="{ footer: 'justify-end' } "
  >
    <UButton
      label="Delete"
      icon="i-lucide-trash-2"
      color="error"
      variant="outline"
      :disabled="isFinalizing || isRegenerating"
    />
    <template #footer="{ close }">
      <UButton
        label="Cancel"
        color="neutral"
        variant="outline"
        :disabled="isDeleting"
        @click="close"
      />
      <UButton
        :label="invoice.status === 'draft' ? 'Delete draft' : 'Delete invoice'"
        color="error"
        :loading="isDeleting"
        @click="deleteInvoice"
      />
    </template>
  </UModal>
</template>
