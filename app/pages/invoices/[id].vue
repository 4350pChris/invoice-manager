<script setup lang="ts">
import { today } from '@internationalized/date'
import type { TableColumn } from '@nuxt/ui'
import { invoicePaymentSchema, type InvoiceSelection, type ProjectRow } from '#shared/schemas/invoices'

const { id } = useRoute().params
const { data: invoice, error, refresh } = await useFetch(`/api/invoices/${id}`)

const currency = new Intl.NumberFormat('en-US', { style: 'currency', currency: 'EUR' })
const formatAmount = (cents: number) => currency.format(cents / 100)

const columns: TableColumn<ProjectRow>[] = [
  { accessorKey: 'projectName', header: 'Project' },
  {
    accessorKey: 'durationMinutes',
    header: 'Time',
    cell: ({ row }) => `${Math.floor(row.original.durationMinutes / 60)}h ${row.original.durationMinutes % 60}m`
  },
  {
    accessorKey: 'netAmountCents',
    header: 'Net amount',
    meta: { class: { td: 'text-right', th: 'text-right' } },
    cell: ({ row }) => formatAmount(row.original.netAmountCents)
  }
]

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

const payment = reactive({ paymentDate: today('Europe/Berlin').toString() })
const { execute: markAsPaid, loading: isMarkingPaid } = useMutation(async () => {
  invoice.value = await $fetch(`/api/invoices/${id}/pay`, { method: 'POST', body: payment })
}, {
  success: 'Invoice marked as paid',
  error: 'Could not mark invoice as paid'
})

const { execute: deleteInvoice, loading: isDeleting } = useMutation(async () => {
  await $fetch(`/api/invoices/${id}`, { method: 'DELETE' })
  await navigateTo('/invoices')
}, {
  success: 'Draft deleted',
  error: 'Could not delete draft'
})
</script>

<template>
  <UContainer class="py-10 w-full space-y-6">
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
        <UModal
          v-if="invoice.status === 'sent'"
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
          @click="regenerateInvoice({ clientId: invoice.clientId, ...invoice.billingPeriod })"
        />
        <UModal
          v-if="invoice.status === 'draft'"
          title="Delete draft?"
          description="The draft and its work entries will be deleted."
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
              label="Delete draft"
              color="error"
              :loading="isDeleting"
              @click="deleteInvoice"
            />
          </template>
        </UModal>
      </div>

      <div class="grid gap-6 md:grid-cols-2">
        <UCard>
          <template #header>
            <h2 class="font-semibold">
              Client
            </h2>
          </template>
          <p>{{ invoice.client.name }}</p>
          <p>{{ invoice.client.address.street }}</p>
          <p>{{ invoice.client.address.postalCode }} {{ invoice.client.address.city }}</p>
          <p>{{ invoice.client.address.country }}</p>
        </UCard>

        <UCard>
          <template #header>
            <h2 class="font-semibold">
              Invoice details
            </h2>
          </template>
          <dl class="grid grid-cols-2 gap-2">
            <dt>Source</dt>
            <dd>{{ invoice.source }}</dd>
            <dt>Billing period</dt>
            <dd>{{ new Date(invoice.billingPeriod.year, invoice.billingPeriod.month - 1).toLocaleDateString('en-US', { month: 'long', year: 'numeric' }) }}</dd>
            <template v-if="invoice.status !== 'draft'">
              <dt>Issue date</dt>
              <dd>{{ invoice.issueDate }}</dd>
              <dt>Payment due</dt>
              <dd>{{ invoice.paymentDueDate ?? '—' }}</dd>
            </template>
            <template v-if="invoice.status === 'paid'">
              <dt>Payment date</dt>
              <dd>{{ invoice.paymentDate }}</dd>
            </template>
            <template v-if="invoice.hourlyRateCents !== null">
              <dt>Hourly rate</dt>
              <dd>{{ formatAmount(invoice.hourlyRateCents) }}</dd>
            </template>
          </dl>
        </UCard>
      </div>

      <UCard>
        <template #header>
          <h2 class="font-semibold">
            Project rows
          </h2>
        </template>
        <UTable
          :data="invoice.rows"
          :columns="columns"
          empty="No work data available"
        />
        <template #footer>
          <dl class="ml-auto grid max-w-xs grid-cols-2 gap-2">
            <dt>Net</dt>
            <dd class="text-right">
              {{ formatAmount(invoice.netAmountCents) }}
            </dd>
            <dt>VAT ({{ invoice.vatRateBasisPoints / 100 }}%)</dt>
            <dd class="text-right">
              {{ formatAmount(invoice.vatAmountCents) }}
            </dd>
            <dt class="font-semibold">
              Gross
            </dt>
            <dd class="text-right font-semibold">
              {{ formatAmount(invoice.grossAmountCents) }}
            </dd>
          </dl>
        </template>
      </UCard>
    </template>
  </UContainer>
</template>
