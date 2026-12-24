<script setup lang="ts">
definePageMeta({ title: 'Expenses' })

const { data: expenses, status } = await useFetch('/api/expenses')
</script>

<template>
  <div class="space-y-6">
    <UAlert
      v-if="status === 'error' || !expenses"
      color="error"
      title="Could not load expenses"
    />
    <ExpensesTable
      v-else
      :expenses="expenses"
    />
  </div>
</template>
