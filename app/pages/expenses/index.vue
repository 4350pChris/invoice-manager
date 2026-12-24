<script setup lang="ts">
const { data: expenses, status } = await useFetch('/api/expenses')
</script>

<template>
  <UContainer class="py-10 w-full h-full">
    <h1 class="text-3xl font-semibold mb-6">
      Expenses
    </h1>
    <ULazyAlert
      v-if="status === 'error' || !expenses"
      color="error"
      title="Could not load expenses"
    />
    <ExpensesTable
      v-else
      :expenses="expenses"
    />
  </UContainer>
</template>
