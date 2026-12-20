<script setup lang="ts">
import {
  type ClientSettings,
  clientSettingsSchema
} from '#shared/schemas/settings'

const { client } = defineProps<{
  client?: ClientSettings
}>()

const emit = defineEmits<{
  save: [settings: ClientSettings]
  create: [settings: ClientSettings]
}>()

const clientFormSchema = clientSettingsSchema.extend({
  hourlyRateCents: clientSettingsSchema.shape.hourlyRateCents.meta({
    title: 'Hourly rate (€)'
  }),
  vatRateBasisPoints: clientSettingsSchema.shape.vatRateBasisPoints.meta({
    title: 'VAT rate (%)'
  })
})
</script>

<template>
  <AutoForm
    :config="{
      submit: { props: { label: client ? 'Save client' : 'Create client' } }
    }"
    :schema="clientFormSchema"
    :initial-state="client"
    @submit="client ? emit('save', $event) : emit('create', $event)"
  >
    <template #address="{ state }">
      <SettingsAddressInput
        v-model="state.address"
        :required="false"
      />
    </template>
    <template #hourlyRateCents="{ state }">
      <SettingsScaledIntegerInput
        v-model="state.hourlyRateCents"
        :schema="clientFormSchema.shape.hourlyRateCents"
      />
    </template>
    <template #vatRateBasisPoints="{ state }">
      <SettingsScaledIntegerInput
        v-model="state.vatRateBasisPoints"
        :schema="clientFormSchema.shape.vatRateBasisPoints"
      />
    </template>
  </AutoForm>
</template>
