<script setup lang="ts">
import type { DashboardResponse } from '#shared/schemas/dashboard'

const { monthly } = defineProps<{
  monthly: DashboardResponse['monthly']
}>()

const data = computed(() => monthly.map(item => ({
  period: formatMonthYear(item),
  revenue: item.revenueNetCents,
  expenses: item.expensesGrossCents
})))
</script>

<template>
  <UCard title="Monthly revenue and expenses">
    <ClientOnly v-if="data.length > 0">
      <UChart
        type="bar"
        :data="data"
        index="period"
        :categories="[
          { key: 'revenue', label: 'Revenue' },
          { key: 'expenses', label: 'Expenses' }
        ]"
        :format="formatAmount"
        :height="280"
        aria-label="Monthly revenue and expenses"
      />
      <template #fallback>
        <div style="height: 280px" />
      </template>
    </ClientOnly>
    <p
      v-else
      class="text-sm text-muted"
    >
      No data for this filter.
    </p>
  </UCard>
</template>
