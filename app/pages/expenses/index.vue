<script setup lang="ts">
definePageMeta({ title: 'Expenses' })

const { data: expenses, status, refresh } = await useFetch('/api/expenses')
</script>

<template>
  <div class="space-y-6">
    <UAlert
      v-if="status === 'error' || !expenses"
      color="error"
      title="Could not load expenses"
    />
    <template v-else>
      <div class="flex justify-end">
        <ExpensesCreateModal @created="refresh()" />
      </div>
      <ExpensesTable
        :expenses="expenses"
        @updated="refresh()"
      />
    </template>
  </div>
</template>
