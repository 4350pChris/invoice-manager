<script setup lang="ts">
import type { TableColumn, TableRow } from '@nuxt/ui'
import type { InvoiceRecord } from '#shared/schemas/invoices'

const { invoices } = defineProps<{
  invoices: InvoiceRecord[]
}>()

const InvoicesStatusBadge = resolveComponent('InvoicesStatusBadge')

const columns: TableColumn<InvoiceRecord>[] = [
  {
    accessorKey: 'client.name',
    header: 'Client'
  },
  {
    accessorKey: 'billingPeriod',
    header: 'Period',
    cell: ({ row }) => {
      const { billingPeriod } = row.original
      const asDate = new Date(billingPeriod.year, billingPeriod.month - 1)
      return asDate.toLocaleDateString('en-US', { month: 'long', year: 'numeric' })
    }
  },
  {
    accessorKey: 'number',
    header: 'Invoice Number',
    cell: ({ row }) => {
      if (row.original.status === 'draft') {
        return '-'
      } else {
        return row.original.number
      }
    }
  },
  {
    accessorKey: 'total',
    header: 'Gross',
    cell: ({ row }) => {
      const amount = row.original.grossAmountCents / 100
      return new Intl.NumberFormat('en-US', {
        style: 'currency',
        currency: 'EUR'
      }).format(amount)
    }
  },
  {
    accessorKey: 'status',
    header: 'Status',
    cell: ({ row }) => {
      const status = row.original.status
      return h(InvoicesStatusBadge, { status })
    }
  }
]

function onSelect(_: Event, row: TableRow<InvoiceRecord>) {
  const invoiceId = row.original.id
  navigateTo(`/invoices/${invoiceId}`)
}
</script>

<template>
  <UTable
    :data="invoices"
    :columns="columns"
    class="flex-1"
    @select="onSelect"
  />
</template>
