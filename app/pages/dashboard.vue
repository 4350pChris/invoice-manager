<script setup lang="ts">
const [{ data: clients }, { data: invoices }] = await Promise.all([
  useFetch('/api/clients'),
  useFetch('/api/invoices')
])

const filters = reactive({
  year: 'all',
  month: 'all',
  clientId: 'all'
})

const query = computed(() => ({
  year: filters.year === 'all' ? undefined : filters.year,
  month: filters.year === 'all' || filters.month === 'all' ? undefined : filters.month,
  clientId: filters.clientId === 'all' ? undefined : filters.clientId
}))

const { data: dashboard, status, error } = await useFetch('/api/dashboard', { query })

const currentYear = new Date().getFullYear()

const yearOptions = computed(() => {
  const years = new Set(
    (invoices.value ?? [])
      .filter(invoice => invoice.status !== 'draft')
      .map(invoice => invoice.year)
  )
  years.add(currentYear)
  return [
    { label: 'All years', value: 'all' },
    ...[...years].sort((a, b) => b - a).map(year => ({
      label: String(year),
      value: String(year)
    }))
  ]
})

const clientOptions = computed(() => [
  { label: 'All clients', value: 'all' },
  ...(clients.value ?? []).map(client => ({
    label: client.name,
    value: String(client.id)
  }))
])
</script>

<template>
  <UContainer class="py-10 w-full space-y-6">
    <h1 class="text-3xl font-semibold">
      Dashboard
    </h1>

    <UCard>
      <DashboardFilters
        v-model:year="filters.year"
        v-model:month="filters.month"
        v-model:client-id="filters.clientId"
        :year-options="yearOptions"
        :client-options="clientOptions"
      />
    </UCard>

    <ULazyAlert
      v-if="status === 'error' || error || !dashboard"
      color="error"
      title="Could not load dashboard"
    />

    <div
      v-else
      class="space-y-6"
      :class="{ 'opacity-60': status === 'pending' }"
    >
      <DashboardSummaryCards :totals="dashboard.totals" />
      <div class="grid gap-6 lg:grid-cols-2">
        <DashboardMonthlyChart :monthly="dashboard.monthly" />
        <DashboardRevenueByClient :clients="dashboard.revenueByClient" />
      </div>
      <DashboardTaxSection :tax="dashboard.tax" />
    </div>
  </UContainer>
</template>
