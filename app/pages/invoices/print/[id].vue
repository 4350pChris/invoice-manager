<script setup lang="ts">
definePageMeta({ layout: false })

const { id } = useRoute().params
const { data: invoice, error } = await useFetch(`/api/invoices/${id}`)

if (error.value) {
  throw createError(error.value)
}
if (!invoice.value || invoice.value.source !== 'solidtime' || invoice.value.status === 'draft') {
  throw createError({ statusCode: 404, message: 'Printable invoice not found' })
}
</script>

<template>
  <main
    v-if="invoice"
    data-invoice-print
  >
    <InvoicesDocument :invoice="invoice" />
    <InvoicesWorkReport :invoice="invoice" />
  </main>
</template>
