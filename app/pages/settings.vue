<script setup lang="ts">
import { AddressInput } from '#components'
import { businessSchema, type Business } from '#shared/schemas/business'
import type { Client } from '#shared/schemas/clients'

const [business, clients] = await Promise.all([
  useFetch('/api/business'),
  useFetch('/api/clients')
])
const solidtimeClients = useLazyFetch('/api/solidtime/clients')

const isCreatingClient = ref(false)
const businessFormSchema = businessSchema.extend({
  address: businessSchema.shape.address.meta({ title: null, input: { component: AddressInput } })
})

const settingsMessages = { success: 'Settings saved', error: 'Could not save settings' }

const { execute: saveBusiness, loading: savingBusiness } = useMutation((settings: Business) =>
  $fetch('/api/business', { method: 'PUT', body: settings }), settingsMessages)

const { execute: saveClient, loading: savingClient } = useMutation(async (id: number, settings: Client) => {
  const { settings: updatedClient } = await $fetch(`/api/clients/${id}`, { method: 'PUT', body: settings })
  clients.data.value = (clients.data.value ?? []).map(client => client.id === id ? updatedClient : client)
}, settingsMessages)

const { execute: createClient, loading: creatingClient } = useMutation(async (settings: Client) => {
  const client = await $fetch('/api/clients', { method: 'POST', body: settings })
  clients.data.value = [...(clients.data.value ?? []), client]
  isCreatingClient.value = false
}, {
  success: 'Client created',
  error: 'Could not create client'
})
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
            submit: { props: { label: 'Save settings', loading: savingBusiness } }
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
              :disabled="creatingClient"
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
          :loading="creatingClient"
          @create="createClient"
        />
        <ClientsForm
          v-for="client in clients.data.value ?? []"
          :key="client.id"
          :client="client"
          :solidtime-clients="solidtimeClients.data.value ?? []"
          :solidtime-clients-status="solidtimeClients.status.value"
          :loading="savingClient"
          @save="saveClient(client.id, $event)"
        />
      </UCard>

      <InvoicesNumberingSettings />
    </div>
  </UContainer>
</template>
