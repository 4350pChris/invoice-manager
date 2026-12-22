<script setup lang="ts">
import { AddressInput } from '#components'
import { businessSchema, type Business } from '#shared/schemas/business'
import type { Client } from '#shared/schemas/clients'

const [business, clients] = await Promise.all([
  useFetch('/api/business'),
  useFetch('/api/clients')
])
const solidtimeClients = useLazyFetch('/api/solidtime/clients')

const toast = useToast()
const isCreatingClient = ref(false)
const businessFormSchema = businessSchema.extend({
  address: businessSchema.shape.address.meta({ title: null, input: { component: AddressInput } })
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

async function saveBusiness(settings: Business) {
  await saveSettings(() =>
    $fetch('/api/business', {
      method: 'PUT',
      body: settings
    })
  )
}

async function saveClient(id: number, settings: Client) {
  await saveSettings(async () => {
    const { settings: updatedClient } = await $fetch(`/api/clients/${id}`, {
      method: 'PUT',
      body: settings
    })

    clients.data.value = (clients.data.value ?? []).map(client => client.id === id ? updatedClient : client)
  })
}

async function createClient(settings: Client) {
  try {
    const client = await $fetch('/api/clients', {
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
          @submit="saveBusiness"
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
        <ClientsForm
          v-if="isCreatingClient"
          class="pb-4"
          :solidtime-clients="solidtimeClients.data.value ?? []"
          :solidtime-clients-status="solidtimeClients.status.value"
          @create="createClient"
        />
        <ClientsForm
          v-for="client in clients.data.value ?? []"
          :key="client.id"
          :client="client"
          :solidtime-clients="solidtimeClients.data.value ?? []"
          :solidtime-clients-status="solidtimeClients.status.value"
          @save="saveClient(client.id, $event)"
        />
      </UCard>

      <InvoicesNumberingSettings />
    </div>
  </UContainer>
</template>
