<script setup lang="ts">
import type { DashboardResponse } from '#shared/schemas/dashboard'

const { clients } = defineProps<{
  clients: DashboardResponse['revenueByClient']
}>()

const total = computed(() => clients.reduce(
  (sum, client) => sum + client.revenueNetCents,
  0
))

function share(client: DashboardResponse['revenueByClient'][number]) {
  return total.value > 0
    ? Math.round(client.revenueNetCents / total.value * 100)
    : 0
}
</script>

<template>
  <UCard title="Revenue by client">
    <div
      v-if="clients.length > 0"
      class="space-y-4"
    >
      <div
        v-for="client in clients"
        :key="client.clientId"
        class="space-y-1"
      >
        <div class="flex items-center justify-between gap-4 text-sm">
          <span class="font-medium">{{ client.clientName }}</span>
          <span class="tabular-nums">
            {{ formatAmount(client.revenueNetCents) }}
            <span class="text-muted">
              ({{ share(client) }}%)
            </span>
          </span>
        </div>
        <UProgress
          :model-value="share(client)"
          size="sm"
        />
      </div>
    </div>
    <p
      v-else
      class="text-sm text-muted"
    >
      No revenue for this filter.
    </p>
  </UCard>
</template>
