<script setup lang="ts">
import {
  type Client,
  clientSchema,
  solidtimeBilledClientSchema
} from '#shared/schemas/settings'
import type { FormSubmitEvent } from '@nuxt/ui'
import type { z } from 'zod'

const { client } = defineProps<{
  client?: Client
}>()

const emit = defineEmits<{
  save: [settings: Client]
  create: [settings: Client]
}>()

const state = ref<Partial<Omit<z.input<typeof solidtimeBilledClientSchema>, 'billingSource'>> & { billingSource: Client['billingSource'] }>({
  ...client,
  billingSource: client?.billingSource ?? 'pdf'
})
const formName = useId()

watch(() => client, (updated) => {
  if (updated) {
    state.value = { ...updated }
  }
})

function submit(event: FormSubmitEvent<Client>) {
  if (client) {
    emit('save', event.data)
  } else {
    emit('create', event.data)
  }
}
</script>

<template>
  <UForm
    :name="formName"
    :schema="clientSchema"
    :state="state"
    class="space-y-4"
    @submit="submit"
  >
    <UFormField
      name="billingSource"
      label="Billing source"
    >
      <USelect
        v-model="state.billingSource"
        :items="[
          { label: 'PDF import', value: 'pdf' },
          { label: 'Solidtime', value: 'solidtime' }
        ]"
        class="w-full"
      />
    </UFormField>

    <UFormField
      name="name"
      label="Name"
    >
      <UInput
        v-model="state.name"
        class="w-full"
      />
    </UFormField>

    <UFormField name="address">
      <SettingsAddressInput v-model="state.address" />
    </UFormField>

    <template v-if="state.billingSource === 'solidtime'">
      <UFormField
        name="solidtimeClientId"
        label="Solidtime client ID"
      >
        <UInput
          v-model="state.solidtimeClientId"
          class="w-full"
        />
      </UFormField>
      <UFormField
        name="invoiceRecipientEmail"
        label="Invoice recipient email"
      >
        <UInput
          v-model="state.invoiceRecipientEmail"
          type="email"
          class="w-full"
        />
      </UFormField>
      <UFormField
        name="hourlyRateCents"
        label="Hourly rate (€)"
      >
        <SettingsScaledIntegerInput
          v-model="state.hourlyRateCents"
          :schema="solidtimeBilledClientSchema.shape.hourlyRateCents"
        />
      </UFormField>
      <UFormField
        name="vatRateBasisPoints"
        label="VAT rate (%)"
      >
        <SettingsScaledIntegerInput
          v-model="state.vatRateBasisPoints"
          :schema="solidtimeBilledClientSchema.shape.vatRateBasisPoints"
        />
      </UFormField>
    </template>

    <UButton
      type="submit"
      :label="client ? 'Save client' : 'Create client'"
    />
  </UForm>
</template>
