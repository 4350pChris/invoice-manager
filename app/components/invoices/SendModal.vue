<script setup lang="ts">
import { invoiceEmailSchema, type InvoiceEmail, type InvoiceRecord } from '#shared/schemas/invoices'

const { invoice } = defineProps<{ invoice: InvoiceRecord }>()
const emit = defineEmits<{ sent: [invoice: InvoiceRecord] }>()
const toast = useToast()
const open = ref(false)
const isSending = ref(false)
const period = new Intl.DateTimeFormat('de-DE', { month: 'long', year: 'numeric', timeZone: 'UTC' })
  .format(new Date(Date.UTC(invoice.billingPeriod.year, invoice.billingPeriod.month - 1)))
const state = reactive<InvoiceEmail>({
  recipient: invoice.client.invoiceRecipientEmail ?? '',
  subject: `Rechnung für ${period}`,
  body: `Anbei die Rechnung für ${period}`
})

async function send() {
  isSending.value = true
  try {
    const updatedInvoice = await $fetch(`/api/invoices/${invoice.id}/send`, { method: 'POST', body: state })
    emit('sent', updatedInvoice)
    open.value = false
    toast.add({ title: 'Invoice sent', color: 'success' })
  } catch (error) {
    toast.add({ title: 'Could not send invoice', description: error instanceof Error ? error.message : undefined, color: 'error' })
  } finally {
    isSending.value = false
  }
}
</script>

<template>
  <UModal
    v-model:open="open"
    title="Send invoice"
  >
    <UButton
      label="Send invoice"
      icon="i-lucide-mail"
    />
    <template #body>
      <UForm
        :schema="invoiceEmailSchema"
        :state="state"
        class="space-y-4"
        @submit="send"
      >
        <UFormField
          label="Recipient"
          name="recipient"
        >
          <UInput
            v-model="state.recipient"
            type="email"
            class="w-full"
          />
        </UFormField>
        <UFormField
          label="Subject"
          name="subject"
        >
          <UInput
            v-model="state.subject"
            class="w-full"
          />
        </UFormField>
        <UFormField
          label="Message"
          name="body"
        >
          <UTextarea
            v-model="state.body"
            class="w-full"
          />
        </UFormField>
        <UFormField label="Attachment">
          <UButton
            :to="`/api/invoices/${invoice.id}/pdf`"
            target="_blank"
            label="Invoice PDF"
            icon="i-lucide-file-text"
            variant="outline"
          />
        </UFormField>
        <div class="flex justify-end">
          <UButton
            type="submit"
            label="Send"
            :loading="isSending"
          />
        </div>
      </UForm>
    </template>
  </UModal>
</template>
