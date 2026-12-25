<script setup lang="ts">
import type { ExpenseCategory, ExpenseRecord } from '#shared/schemas/expenses'
import { expenseCategories } from '#shared/schemas/expenses'

const { expense } = defineProps<{ expense: ExpenseRecord }>()

const emit = defineEmits<{ updated: [expense: ExpenseRecord] }>()

const items = expenseCategories.map(value => ({ value, label: formatCategory(value) }))

const { execute } = useMutation(
  (category: ExpenseCategory) => $fetch<ExpenseRecord>(`/api/expenses/${expense.id}/category`, { method: 'PUT', body: { category } }),
  { success: 'Category updated', error: 'Could not update the category' }
)

async function change(category: ExpenseCategory) {
  const updated = await execute(category)
  if (updated) {
    emit('updated', updated)
  }
}
</script>

<template>
  <USelect
    :model-value="expense.category"
    :items="items"
    size="sm"
    @update:model-value="change($event)"
  />
</template>
