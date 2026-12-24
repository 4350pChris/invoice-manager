<script setup lang="ts">
const { data: expenses, status } = await useFetch('/api/expenses')
</script>

<template>
  <div class="contents">
    <h1 class="text-3xl font-semibold">
      Expenses
    </h1>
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
