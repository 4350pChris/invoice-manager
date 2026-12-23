<script setup lang="ts">
import { billingMonthSchema, billingYearSchema } from '#shared/schemas/domain'

const month = defineModel<number | undefined>('month', { required: true })
const year = defineModel<number | undefined>('year', { required: true })

const minMonth = billingMonthSchema.minValue ?? 1
const maxMonth = billingMonthSchema.maxValue ?? 12
const monthItems = Array.from({ length: maxMonth - minMonth + 1 }, (_, index) => {
  const value = minMonth + index
  return { label: String(value), value }
})
</script>

<template>
  <div class="grid grid-cols-2 gap-2">
    <UFormField
      name="month"
      label="Month"
    >
      <USelect
        v-model="month"
        :items="monthItems"
        class="w-full"
      />
    </UFormField>
    <UFormField
      name="year"
      label="Year"
    >
      <UInputNumber
        :model-value="year"
        :format-options="{ useGrouping: false }"
        :min="billingYearSchema.minValue ?? undefined"
        :max="billingYearSchema.maxValue ?? undefined"
        class="w-full"
        @update:model-value="year = $event ?? year"
      />
    </UFormField>
  </div>
</template>
