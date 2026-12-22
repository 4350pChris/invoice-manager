<script setup lang="ts">
import {
  type Client,
  clientSchema,
  solidtimeBilledClientSchema
} from '#shared/schemas/clients'
import type { FormSubmitEvent } from '@nuxt/ui'
import type { SolidtimeClient } from '~~/server/integrations/solidtime/schemas'

const { client, loading } = defineProps<{
  client?: Client
  loading?: boolean
  solidtimeClients: SolidtimeClient[]
  solidtimeClientsStatus: 'idle' | 'pending' | 'success' | 'error'
}>()

const emit = defineEmits<{
  save: [settings: Client]
  create: [settings: Client]
}>()

const state = ref<Partial<Client>>({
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
      name="name"
      label="Name"
    >
      <UInput
        v-model="state.name"
        class="w-full"
      />
    </UFormField>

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

    <UFormField name="address">
      <AddressInput v-model="state.address" />
    </UFormField>

    <template v-if="state.billingSource === 'solidtime'">
      <UFormField
        name="solidtimeClientId"
        label="Solidtime client"
        :error="solidtimeClientsStatus === 'error' ? 'Could not load Solidtime clients' : undefined"
      >
        <USelect
          v-model="state.solidtimeClientId"
          :items="solidtimeClients"
          value-key="id"
          label-key="name"
          placeholder="Select a Solidtime client"
          :loading="solidtimeClientsStatus === 'pending'"
          :disabled="solidtimeClientsStatus !== 'success'"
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
        <ScaledIntegerInput
          v-model="state.hourlyRateCents"
          :schema="solidtimeBilledClientSchema.shape.hourlyRateCents"
        />
      </UFormField>
      <UFormField
        name="vatRateBasisPoints"
        label="VAT rate (%)"
      >
        <ScaledIntegerInput
          v-model="state.vatRateBasisPoints"
          :schema="solidtimeBilledClientSchema.shape.vatRateBasisPoints"
        />
      </UFormField>
    </template>

    <UButton
      type="submit"
      :label="client ? 'Save client' : 'Create client'"
      :loading
    />
  </UForm>
</template>
