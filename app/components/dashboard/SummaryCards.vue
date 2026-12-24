<script setup lang="ts">
import type { DashboardResponse } from '#shared/schemas/dashboard'

const { totals } = defineProps<{
  totals: DashboardResponse['totals']
}>()

const hours = computed(() => new Intl.NumberFormat('en-US', {
  maximumFractionDigits: 2
}).format(totals.billableSeconds / 3600))
</script>

<template>
  <div class="grid gap-4 sm:grid-cols-2 xl:grid-cols-5">
    <UCard>
      <p class="text-sm text-muted">
        Revenue
      </p>
      <p class="text-2xl font-semibold mt-1">
        {{ formatAmount(totals.revenueNetCents) }}
      </p>
      <p class="text-sm text-muted mt-1">
        Net invoice amounts
      </p>
    </UCard>
    <UCard>
      <p class="text-sm text-muted">
        Expenses
      </p>
      <p class="text-2xl font-semibold mt-1">
        {{ formatAmount(totals.expensesGrossCents) }}
      </p>
      <p class="text-sm text-muted mt-1">
        Gross expense amounts
      </p>
    </UCard>
    <UCard>
      <p class="text-sm text-muted">
        Cash received
      </p>
      <p class="text-2xl font-semibold mt-1">
        {{ formatAmount(totals.cashReceivedCents) }}
      </p>
      <div class="text-sm text-muted mt-1 space-y-1">
        <p>Direct: {{ formatAmount(totals.directCashReceivedCents) }}</p>
        <p>Junico payout: {{ formatAmount(totals.junicoPayoutCents) }}</p>
        <p
          v-if="totals.pendingJunicoPayoutCount > 0"
          class="text-warning"
        >
          Pending: {{ formatAmount(totals.pendingJunicoPayoutCents) }}
          ({{ totals.pendingJunicoPayoutCount }} {{ totals.pendingJunicoPayoutCount === 1 ? 'invoice' : 'invoices' }})
        </p>
      </div>
    </UCard>
    <UCard>
      <p class="text-sm text-muted">
        Outstanding
      </p>
      <p class="text-2xl font-semibold mt-1">
        {{ formatAmount(totals.outstandingGrossCents) }}
      </p>
      <p class="text-sm text-muted mt-1">
        {{ totals.outstandingCount }} {{ totals.outstandingCount === 1 ? 'invoice' : 'invoices' }}
      </p>
    </UCard>
    <UCard>
      <div class="flex items-start justify-between gap-2">
        <p class="text-sm text-muted">
          Billable hours
        </p>
        <UBadge
          v-if="totals.hoursIncomplete"
          color="warning"
          variant="subtle"
          label="Incomplete"
          size="sm"
        />
      </div>
      <p class="text-2xl font-semibold mt-1">
        {{ hours }} h
      </p>
      <p
        v-if="totals.hoursIncomplete"
        class="text-sm text-muted mt-1"
      >
        Some invoices have no work-hour data
      </p>
      <p
        v-else
        class="text-sm text-muted mt-1"
      >
        Recorded work hours
      </p>
    </UCard>
  </div>
</template>
