<script setup lang="ts">
import type { TableColumn, TableRow } from '@nuxt/ui'
import type { InvoiceRecord } from '#shared/schemas/invoices'
import { invoiceStatuses } from '#shared/schemas/invoices'

const { invoices } = defineProps<{
  invoices: InvoiceRecord[]
}>()

const columnFilters = ref<Array<{ id: string, value: unknown }>>([])

const InvoicesStatusBadge = resolveComponent('InvoicesStatusBadge')

const clientOptions = computed(() => {
  const names = [...new Set(invoices.map(invoice => invoice.client.name))]
  return names.map(name => ({ label: name, value: name }))
})

const statusOptions = invoiceStatuses.map(status => ({
  label: status.charAt(0).toUpperCase() + status.slice(1),
  value: status
}))

const columns = computed<TableColumn<InvoiceRecord>[]>(() => [
  {
    accessorKey: 'year',
    header: ({ column }) => filterHeader(column, 'Period', yearOptions(invoices.map(invoice => invoice.year))),
    filterFn: 'equals',
    cell: ({ row }) => formatMonthYear(row.original)
  },
  {
    accessorKey: 'client.name',
    header: ({ column }) => filterHeader(column, 'Client', clientOptions.value),
    filterFn: 'equals'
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
    header: ({ column }) => filterHeader(column, 'Status', statusOptions),
    filterFn: 'equals',
    cell: ({ row }) => {
      const status = row.original.status
      return h(InvoicesStatusBadge, { status })
    }
  }
])

function onSelect(_: Event, row: TableRow<InvoiceRecord>) {
  const invoiceId = row.original.id
  navigateTo(`/invoices/${invoiceId}`)
}
</script>

<template>
  <UTable
    v-model:column-filters="columnFilters"
    :data="invoices"
    :columns="columns"
    class="flex-1"
    @select="onSelect"
  />
</template>
