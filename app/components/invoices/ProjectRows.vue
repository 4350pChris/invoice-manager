<script setup lang="ts">
import type { TableColumn } from '@nuxt/ui'
import type { InvoiceRecord, ProjectRow } from '#shared/schemas/invoices'

const { invoice } = defineProps<{ invoice: InvoiceRecord }>()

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
</script>

<template>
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
