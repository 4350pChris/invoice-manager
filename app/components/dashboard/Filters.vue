<script setup lang="ts">
const { yearOptions, clientOptions } = defineProps<{
  yearOptions: Array<{ label: string, value: string }>
  clientOptions: Array<{ label: string, value: string }>
}>()

const year = defineModel<string>('year', { required: true })
const month = defineModel<string>('month', { required: true })
const clientId = defineModel<string>('clientId', { required: true })

const monthOptions = computed(() => [
  { label: 'All months', value: 'all' },
  ...Array.from({ length: 12 }, (_, index) => ({
    label: new Date(2026, index).toLocaleDateString('en-US', { month: 'long' }),
    value: String(index + 1)
  }))
])

const state = computed(() => ({
  year: year.value,
  month: month.value,
  clientId: clientId.value
}))

watch(year, (value) => {
  if (value === 'all') {
    month.value = 'all'
  }
})
</script>

<template>
  <UForm
    :state="state"
    class="grid gap-4 sm:grid-cols-3"
  >
    <UFormField
      name="year"
      label="Year"
    >
      <USelect
        v-model="year"
        :items="yearOptions"
        class="w-full"
      />
    </UFormField>
    <UFormField
      name="month"
      label="Month"
    >
      <USelect
        v-model="month"
        :items="monthOptions"
        :disabled="year === 'all'"
        class="w-full"
      />
    </UFormField>
    <UFormField
      name="clientId"
      label="Client"
    >
      <USelect
        v-model="clientId"
        :items="clientOptions"
        class="w-full"
      />
    </UFormField>
  </UForm>
</template>
