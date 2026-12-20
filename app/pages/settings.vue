<script setup lang="ts">
import { SettingsAddressInput } from '#components'
import {
  businessSettingsSchema,
  type BusinessSettings,
  type Client
} from '#shared/schemas/settings'

const [business, clients] = await Promise.all([
  useFetch('/api/settings/business'),
  useFetch('/api/settings/clients')
])
const solidtimeClients = useLazyFetch('/api/solidtime/clients')

const toast = useToast()
const isCreatingClient = ref(false)
const businessFormSchema = businessSettingsSchema.extend({
  address: businessSettingsSchema.shape.address.meta({ title: null, input: { component: SettingsAddressInput } })
})

async function saveSettings(
  cb: () => Promise<void>
) {
  try {
    await cb()
    toast.add({ title: 'Settings saved', color: 'success' })
  } catch {
    toast.add({ title: 'Could not save settings', color: 'error' })
  }
}

async function saveBusinessSettings(settings: BusinessSettings) {
  await saveSettings(() =>
    $fetch('/api/settings/business', {
      method: 'PUT',
      body: settings
    })
  )
}

async function saveClient(id: string, settings: Client) {
  await saveSettings(async () => {
    const { settings: updatedClient } = await $fetch(`/api/settings/clients/${id}`, {
      method: 'PUT',
      body: settings
    })

    clients.data.value = (clients.data.value ?? []).map(client => client._id === id ? updatedClient : client)
  })
}

async function createClient(settings: Client) {
  try {
    const client = await $fetch('/api/settings/clients', {
      method: 'POST',
      body: settings
    })

    clients.data.value = [...(clients.data.value ?? []), client]
    isCreatingClient.value = false
    toast.add({ title: 'Client created', color: 'success' })
  } catch {
    toast.add({ title: 'Could not create client', color: 'error' })
  }
}
</script>

<template>
  <UContainer class="py-10 w-full">
    <h1 class="text-3xl font-semibold mb-6">
      Settings
    </h1>

    <LazyUAlert
      v-if="business.error.value || clients.error.value"
      color="error"
      title="Could not load settings"
    />
    <div
      v-else
      class="grid gap-6 lg:grid-cols-2 items-start"
    >
      <UCard>
        <template #header>
          <h2 class="text-xl font-semibold">
            Business details
          </h2>
        </template>

        <AutoForm
          name="business-settings"
          :schema="businessFormSchema"
          :initial-state="
            business.data.value?.settings ?? undefined
          "
          :config="{
            submit: { props: { label: 'Save settings' } }
          }"
          @submit="saveBusinessSettings"
        />
      </UCard>

      <UCard :ui="{ body: 'space-y-4 divide-y divide-default' }">
        <template #header>
          <div class="flex items-center justify-between gap-4">
            <h2 class="text-xl font-semibold">
              Clients
            </h2>
            <UButton
              :label="isCreatingClient ? 'Cancel' : 'Add client'"
              :variant="isCreatingClient ? 'ghost' : 'solid'"
              @click="isCreatingClient = !isCreatingClient"
            />
          </div>
        </template>
        <LazyUEmpty
          v-if="!isCreatingClient && clients.data.value?.length === 0"
          title="No clients found"
          description="Add a client to manage their settings"
        />
        <SettingsClientForm
          v-if="isCreatingClient"
          class="pb-4"
          :solidtime-clients="solidtimeClients.data.value ?? []"
          :solidtime-clients-status="solidtimeClients.status.value"
          @create="createClient"
        />
        <SettingsClientForm
          v-for="client in clients.data.value ?? []"
          :key="client._id"
          :client="client"
          :solidtime-clients="solidtimeClients.data.value ?? []"
          :solidtime-clients-status="solidtimeClients.status.value"
          @save="saveClient(client._id, $event)"
        />
      </UCard>
    </div>
  </UContainer>
</template>
