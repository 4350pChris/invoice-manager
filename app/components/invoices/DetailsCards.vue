<script setup lang="ts">
import type { InvoiceRecord } from '#shared/schemas/invoices'

const { invoice } = defineProps<{ invoice: InvoiceRecord }>()
</script>

<template>
  <div class="grid gap-6 md:grid-cols-2">
    <UCard>
      <template #header>
        <h2 class="font-semibold">
          Client
        </h2>
      </template>
      <p>{{ invoice.client.name }}</p>
      <p>{{ invoice.client.address.street }}</p>
      <p>{{ invoice.client.address.postalCode }} {{ invoice.client.address.city }}</p>
      <p>{{ invoice.client.address.country }}</p>
    </UCard>

    <UCard>
      <template #header>
        <h2 class="font-semibold">
          Invoice details
        </h2>
      </template>
      <dl class="grid grid-cols-2 gap-2">
        <dt>Source</dt>
        <dd>{{ invoice.source }}</dd>
        <dt>Billing period</dt>
        <dd>{{ new Date(invoice.billingPeriod.year, invoice.billingPeriod.month - 1).toLocaleDateString('en-US', { month: 'long', year: 'numeric' }) }}</dd>
        <template v-if="invoice.status !== 'draft'">
          <dt>Issue date</dt>
          <dd>{{ invoice.issueDate }}</dd>
          <dt>Payment due</dt>
          <dd>{{ invoice.paymentDueDate ?? '—' }}</dd>
        </template>
        <template v-if="invoice.status === 'paid'">
          <dt>Payment date</dt>
          <dd>{{ invoice.paymentDate }}</dd>
        </template>
        <template v-if="invoice.hourlyRateCents !== null">
          <dt>Hourly rate</dt>
          <dd>{{ formatAmount(invoice.hourlyRateCents) }}</dd>
        </template>
      </dl>
    </UCard>
  </div>
</template>
