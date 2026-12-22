<script setup lang="ts">
import type { ClientRecord } from '#shared/schemas/clients'
import { invoiceSelectionSchema, type InvoiceSelection } from '~~/shared/schemas/invoices'
import { today, getLocalTimeZone } from '@internationalized/date'

const { clients } = defineProps<{
  clients: ClientRecord[] | undefined
  loading: boolean
}>()
const emit = defineEmits<{
  submit: [selection: InvoiceSelection, close: () => void]
}>()

const pastMonth = today(getLocalTimeZone()).subtract({ months: 1 })

const state = shallowRef<Partial<InvoiceSelection>>({
  year: pastMonth.year,
  month: pastMonth.month,
  clientId: undefined
})

const onlySolidtimeClients = useArrayFilter(() => clients ?? [],
  ({ billingSource }) => billingSource === 'solidtime'
)
</script>

<template>
  <UModal
    title="New Invoice"
  >
    <UButton
      label="New Invoice"
      :loading
    />
    <template #content="{ close }">
      <UForm
        :name="useId()"
        :schema="invoiceSelectionSchema"
        :state="state"
        class="space-y-4 m-4"
        @submit="emit('submit', $event.data, close)"
      >
        <UFormField
          name="clientId"
          label="Client"
        >
          <USelect
            v-model="state.clientId"
            :items="onlySolidtimeClients.map((c) => ({ label: c.name, value: c.id })) || []"
            placeholder="Select Client"
          />
        </UFormField>
        <UFormField
          name="year"
          label="Year"
        >
          <UInput
            v-model="state.year"
            type="number"
            placeholder="Enter Year"
          />
        </UFormField>
        <UFormField
          name="month"
          label="Month"
        >
          <UInput
            v-model="state.month"
            type="number"
            placeholder="Enter Month"
          />
        </UFormField>
        <div class="flex justify-end gap-2">
          <UButton
            label="Cancel"
            variant="ghost"
            @click="close()"
          />
          <UButton
            label="Create Invoice"
            type="submit"
            :loading
          />
        </div>
      </UForm>
    </template>
  </UModal>
</template>
