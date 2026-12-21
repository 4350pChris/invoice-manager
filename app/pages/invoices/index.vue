<script setup lang="ts">
const [{ data: invoices, status: invoicesStatus }, { data: clients }] = await Promise.all([
  useFetch('/api/invoices'),
  useFetch('/api/clients')
])
</script>

<template>
  <UContainer class="py-10 w-full h-full">
    <div class="flex justify-between items-center">
      <h1 class="text-3xl font-semibold mb-6">
        Invoices
      </h1>
      <InvoicesCreationModal
        :clients="clients"
      />
    </div>
    <ULazyAlert
      v-if="invoicesStatus === 'error' || !invoices"
      color="error"
      title="Could not load invoices"
    />
    <InvoicesTable
      v-else
      :invoices="invoices"
    />
  </UContainer>
</template>
