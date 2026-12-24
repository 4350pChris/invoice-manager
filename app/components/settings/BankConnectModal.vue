<script setup lang="ts">
const open = defineModel<boolean>('open', { default: false })

const aspsps = useLazyFetch('/api/bank/aspsps', { immediate: false })
const selectedAspsp = ref('')

watch(open, (isOpen) => {
  if (isOpen) {
    selectedAspsp.value = ''
    aspsps.execute()
  }
})

const aspspItems = computed(() =>
  (aspsps.data.value?.aspsps ?? []).map(aspsp => ({ label: aspsp.name, value: aspsp.name }))
)
const selectedAspspData = computed(() =>
  aspsps.data.value?.aspsps.find(aspsp => aspsp.name === selectedAspsp.value) ?? null
)

// Sending the user to the bank page ends the SPA session; the consent link
// opens in this tab and the bank redirects back afterwards.
const { execute: connect, loading: connecting } = useMutation(async (aspsp: { name: string, country: string }) => {
  const { url } = await $fetch('/api/bank/connect', { method: 'POST', body: aspsp })
  window.location.assign(url)
}, {
  success: 'Opening your bank…',
  error: 'Could not start the bank connection'
})
</script>

<template>
  <UModal
    v-model:open="open"
    title="Connect your bank"
    description="Choose your bank and agree to data sharing on its page"
  >
    <template #body>
      <div class="space-y-4">
        <UAlert
          v-if="aspsps.error.value"
          color="error"
          title="Could not load banks"
          :description="aspsps.error.value.message"
        />
        <USelect
          v-else
          v-model="selectedAspsp"
          :items="aspspItems"
          placeholder="Choose your bank"
          :loading="aspsps.status.value === 'pending'"
          class="w-full"
        />
        <UButton
          label="Connect"
          :disabled="!selectedAspspData"
          :loading="connecting"
          @click="selectedAspspData && connect(selectedAspspData)"
        />
      </div>
    </template>
  </UModal>
</template>
