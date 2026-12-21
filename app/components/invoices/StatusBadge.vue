<script setup lang="ts">
import type { InvoiceStatus } from '#shared/schemas/invoices'
import type { BadgeProps } from '@nuxt/ui'

const { status } = defineProps<{
  status: InvoiceStatus
}>()

const colorMap: Record<InvoiceStatus, BadgeProps['color']> = {
  draft: 'neutral',
  sent: 'info',
  paid: 'success',
  cancelled: 'error',
  finalized: 'warning'
}
</script>

<template>
  <UBadge
    :color="colorMap[status]"
    class="capitalize"
  >
    {{ status }}
  </UBadge>
</template>
