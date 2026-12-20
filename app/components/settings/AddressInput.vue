<script setup lang="ts">
import type { Address } from '#shared/schemas/settings'

const address = defineModel<Address>({ default: () => ({ street: '', postalCode: '', city: '', country: '' }) })

const fields = [
  { name: 'street', label: 'Street' },
  { name: 'postalCode', label: 'Postal code' },
  { name: 'city', label: 'City' },
  { name: 'country', label: 'Country' }
] as const
</script>

<template>
  <fieldset class="grid gap-3 sm:grid-cols-2">
    <legend class="text-sm font-medium mb-1">
      Address
    </legend>
    <UFormField
      v-for="field in fields"
      :key="field.name"
      :name="`address.${field.name}`"
      :label="field.label"
    >
      <UInput
        :model-value="address[field.name]"
        class="w-full"
        @update:model-value="address = { ...address, [field.name]: $event }"
      />
    </UFormField>
  </fieldset>
</template>
