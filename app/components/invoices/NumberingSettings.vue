<script setup lang="ts">
import { today } from '@internationalized/date'
import { invoiceNumberingSchema } from '#shared/schemas/invoices'

const year = ref(today('Europe/Berlin').year)
const { data: settings, status } = await useFetch(() => `/api/invoice-numbering/${year.value}`)
const toast = useToast()
const isSaving = ref(false)
const schema = invoiceNumberingSchema.pick({ nextSequence: true })
const state = reactive<{ nextSequence?: number }>({})

watch(settings, (value) => {
  state.nextSequence = value?.nextSequence
}, { immediate: true })

async function save(nextSequence: number) {
  isSaving.value = true
  try {
    settings.value = await $fetch(`/api/invoice-numbering/${year.value}`, {
      method: 'PUT',
      body: { nextSequence }
    })
    toast.add({ title: 'Invoice numbering saved', color: 'success' })
  } catch (error) {
    toast.add({ title: 'Could not save invoice numbering', description: error instanceof Error ? error.message : undefined, color: 'error' })
  } finally {
    isSaving.value = false
  }
}
</script>

<template>
  <UCard :ui="{ body: 'space-y-4' }">
    <template #header>
      <h2 class="text-xl font-semibold">
        Invoice numbering
      </h2>
    </template>
    <UFormField label="Year">
      <UInputNumber
        :model-value="year"
        :min="1000"
        :max="9999"
        :format-options="{ useGrouping: false }"
        :disabled="isSaving"
        class="w-full"
        @update:model-value="year = $event ?? year"
      />
    </UFormField>
    <UAlert
      v-if="status === 'error'"
      color="error"
      title="Could not load invoice numbering"
    />
    <USkeleton
      v-else-if="status === 'pending'"
      class="h-9 w-full"
    />
    <UForm
      v-else-if="settings?.year === year"
      :schema="schema"
      :state="state"
      class="space-y-4"
      @submit="save($event.data.nextSequence)"
    >
      <UFormField
        label="Next invoice sequence"
        name="nextSequence"
      >
        <UInputNumber
          v-model="state.nextSequence"
          :min="1"
          :disabled="isSaving"
          class="w-full"
        />
      </UFormField>
      <p class="text-sm text-muted">
        Next invoice number: {{ state.nextSequence ?? '—' }}/{{ year }}
      </p>
      <UButton
        type="submit"
        label="Save settings"
        :loading="isSaving"
      />
    </UForm>
  </UCard>
</template>
