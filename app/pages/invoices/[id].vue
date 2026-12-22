<script setup lang="ts">
import type { TableColumn } from '@nuxt/ui'
import type { ProjectRow } from '#shared/schemas/invoices'

const { id } = useRoute().params
const { data: invoice, error, refresh } = await useFetch(`/api/invoices/${id}`)
const toast = useToast()
const savingProjectId = ref<string>()
const isFinalizing = ref(false)
const descriptions = ref<Record<string, string>>(
  Object.fromEntries(invoice.value?.rows.map(row => [row.projectId, row.description]) ?? [])
)

const hasUnsavedChanges = computed(() => invoice.value?.status === 'draft' && invoice.value.rows.some(row => descriptions.value[row.projectId] !== row.description))

const currency = new Intl.NumberFormat('en-US', { style: 'currency', currency: 'EUR' })
const formatAmount = (cents: number) => currency.format(cents / 100)

const columns: TableColumn<ProjectRow>[] = [
  { accessorKey: 'projectName', header: 'Project' },
  { accessorKey: 'description', header: 'Activity' },
  {
    accessorKey: 'durationMinutes',
    header: 'Time',
    cell: ({ row }) => `${Math.floor(row.original.durationMinutes / 60)}h ${row.original.durationMinutes % 60}m`
  },
  {
    accessorKey: 'netAmountCents',
    header: 'Net amount',
    cell: ({ row }) => formatAmount(row.original.netAmountCents)
  }
]

async function saveDescription(projectId: string) {
  savingProjectId.value = projectId
  try {
    invoice.value = await $fetch(`/api/invoices/${id}/rows/${projectId}`, {
      method: 'PATCH',
      body: { description: descriptions.value[projectId] }
    })
    toast.add({ title: 'Activity saved', color: 'success' })
  } catch {
    toast.add({ title: 'Could not save activity', color: 'error' })
  } finally {
    savingProjectId.value = undefined
  }
}

async function finalizeInvoice() {
  isFinalizing.value = true
  try {
    invoice.value = await $fetch(`/api/invoices/${id}/finalize`, { method: 'POST' })
    toast.add({ title: 'Invoice finalized', color: 'success' })
  } catch {
    await refresh()
    toast.add({ title: invoice.value?.status === 'finalized' ? 'Could not generate PDF' : 'Could not finalize invoice', color: 'error' })
  } finally {
    isFinalizing.value = false
  }
}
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
            :disabled="hasUnsavedChanges || isFinalizing"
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
        <UButton
          v-if="invoice.source === 'solidtime' && (invoice.status === 'draft' || (invoice.status === 'finalized' && invoice.documentId === null))"
          :label="invoice.status === 'draft' ? 'Finalize invoice' : 'Generate PDF'"
          :loading="isFinalizing"
          :disabled="savingProjectId !== undefined || hasUnsavedChanges"
          @click="finalizeInvoice"
        />
      </div>

      <p
        v-if="invoice.status === 'draft' && hasUnsavedChanges"
        class="text-sm text-muted"
      >
        Save activity changes before finalizing.
      </p>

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
        >
          <template #description-cell="{ row }">
            <div
              v-if="invoice.status === 'draft'"
              class="gap-2 flex flex-col items-end"
            >
              <UTextarea
                v-model="descriptions[row.original.projectId]"
                :aria-label="`Activity for ${row.original.projectName}`"
                :disabled="isFinalizing || savingProjectId === row.original.projectId"
                class="w-full"
              />
              <UButton
                label="Save"
                size="sm"
                :loading="savingProjectId === row.original.projectId"
                :disabled="isFinalizing || savingProjectId !== undefined"
                @click="saveDescription(row.original.projectId)"
              />
            </div>
            <span
              v-else
              class="whitespace-normal"
            >{{ row.original.description }}</span>
          </template>
        </UTable>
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
