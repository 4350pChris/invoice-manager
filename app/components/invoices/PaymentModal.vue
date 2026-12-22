<script setup lang="ts">
import { today } from '@internationalized/date'
import { invoicePaymentSchema, type InvoiceRecord } from '#shared/schemas/invoices'

const { invoice } = defineProps<{ invoice: InvoiceRecord }>()
const emit = defineEmits<{ paid: [invoice: InvoiceRecord] }>()
const payment = reactive({ paymentDate: today('Europe/Berlin').toString() })
const { execute: markAsPaid, loading: isMarkingPaid } = useMutation(async () => {
  const updatedInvoice = await $fetch(`/api/invoices/${invoice.id}/pay`, { method: 'POST', body: payment })
  emit('paid', updatedInvoice)
}, {
  success: 'Invoice marked as paid',
  error: 'Could not mark invoice as paid'
})
</script>

<template>
  <UModal
    title="Mark as paid"
  >
    <UButton
      label="Mark as paid"
      icon="i-lucide-check"
    />
    <template #body>
      <UForm
        :schema="invoicePaymentSchema"
        :state="payment"
        class="space-y-4"
        @submit="markAsPaid"
      >
        <UFormField
          label="Payment date"
          name="paymentDate"
        >
          <UInput
            v-model="payment.paymentDate"
            type="date"
            class="w-full"
          />
        </UFormField>
        <UButton
          type="submit"
          label="Save payment"
          :loading="isMarkingPaid"
        />
      </UForm>
    </template>
  </UModal>
</template>
