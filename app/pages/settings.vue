<script setup lang="ts">
import {
  businessSettingsSchema,
  type BusinessSettings,
  type ClientSettings
} from '#shared/schemas/settings'

const [business, clients] = await Promise.all([
  useFetch('/api/settings/business'),
  useFetch('/api/settings/clients')
])

const toast = useToast()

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

async function saveClientSettings(id: string, settings: ClientSettings) {
  await saveSettings(() =>
    $fetch(`/api/settings/clients/${id}`, {
      method: 'PUT',
      body: settings
    })
  )
}
</script>

<template>
  <UContainer class="py-10 w-full">
    <h1 class="text-3xl font-semibold mb-6">
      Settings
    </h1>

    <UAlert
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
          :schema="businessSettingsSchema"
          :initial-state="
            business.data.value ?? undefined
          "
          :config="{
            submit: { props: { label: 'Save settings' } }
          }"
          @submit="saveBusinessSettings"
        />
      </UCard>

      <UCard>
        <template #header>
          <h2 class="text-xl font-semibold">
            Clients
          </h2>
        </template>
        <SettingsClientForm
          v-for="client in clients.data.value ?? []"
          :key="client._id"
          :client="client"
          @save="saveClientSettings(client._id, $event)"
        />
      </UCard>
    </div>
  </UContainer>
</template>
