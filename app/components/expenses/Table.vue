<script setup lang="ts">
import type { TableColumn } from '@nuxt/ui'
import type { ExpenseRecord } from '#shared/schemas/expenses'

const { expenses } = defineProps<{
  expenses: ExpenseRecord[]
}>()

const emit = defineEmits<{ updated: [] }>()

const columnFilters = ref<Array<{ id: string, value: unknown }>>([])

const ExpensesCategorySelect = resolveComponent('ExpensesCategorySelect')
const ExpensesRelatedInvoice = resolveComponent('ExpensesRelatedInvoice')
const UButton = resolveComponent('UButton')

const columns: TableColumn<ExpenseRecord>[] = [
  {
    accessorKey: 'year',
    header: ({ column }) => filterHeader(column, 'Period', yearOptions(expenses.map(expense => expense.year))),
    filterFn: 'equals',
    cell: ({ row }) => formatMonthYear(row.original)
  },
  {
    accessorKey: 'category',
    header: 'Category',
    cell: ({ row }) => h(ExpensesCategorySelect, {
      expense: row.original,
      onUpdated: () => emit('updated')
    })
  },
  {
    id: 'relatedInvoice',
    header: 'Related Invoice',
    cell: ({ row }) => h(ExpensesRelatedInvoice, { expense: row.original })
  },
  {
    accessorKey: 'netAmountCents',
    header: 'Net',
    cell: ({ row }) => formatAmount(row.original.netAmountCents)
  },
  {
    accessorKey: 'vatAmountCents',
    header: 'VAT',
    cell: ({ row }) => formatAmount(row.original.vatAmountCents)
  },
  {
    accessorKey: 'grossAmountCents',
    header: 'Gross',
    cell: ({ row }) => formatAmount(row.original.grossAmountCents)
  },
  {
    id: 'document',
    header: 'PDF',
    cell: ({ row }) => {
      if (row.original.documentId === null) {
        return '—'
      }
      return h(UButton, {
        to: `/api/expenses/${row.original.id}/pdf`,
        target: '_blank',
        label: 'PDF',
        icon: 'i-lucide-file-text',
        size: 'sm',
        variant: 'outline'
      })
    }
  }
]
</script>

<template>
  <UTable
    v-model:column-filters="columnFilters"
    :data="expenses"
    :columns="columns"
    class="flex-1"
  />
</template>
