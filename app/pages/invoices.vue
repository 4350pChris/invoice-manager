<script setup lang="ts">
const { data, status } = await useFetch('/api/invoices')
</script>

<template>
  <UContainer class="py-10 w-full h-full">
    <div class="flex justify-between items-center">
      <h1 class="text-3xl font-semibold mb-6">
        Invoices
      </h1>
      <InvoicesCreationModal />
    </div>
    <ULazyAlert
      v-if="status === 'error' || !data"
      color="error"
      title="Could not load invoices"
    />
    <InvoicesTable
      v-else
      :invoices="data"
    />
  </UContainer>
</template>
