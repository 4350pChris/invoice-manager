<script setup lang="ts">
const status = useFetch('/api/bank/status')
const connection = computed(() => status.data.value?.connection ?? null)
const isConnected = computed(() => connection.value?.status === 'authorized')

const route = useRoute()
const router = useRouter()
const toast = useToast()

// The callback route sends the user back here with a result in the query.
onMounted(() => {
  if (route.query.bankConnected) {
    toast.add({ title: 'Bank connected', color: 'success' })
  } else if (route.query.bankError) {
    toast.add({ title: 'Bank connection failed', description: String(route.query.bankError), color: 'error' })
  }
  if (route.query.bankConnected || route.query.bankError) {
    const query = { ...route.query }
    delete query.bankConnected
    delete query.bankError
    router.replace({ query })
  }
})

const isOpen = ref(false)

const { execute: disconnect, loading: disconnecting } = useMutation(async () => {
  await $fetch('/api/bank', { method: 'DELETE' })
  await status.refresh()
}, {
  success: 'Bank disconnected',
  error: 'Could not disconnect the bank'
})
</script>

<template>
  <div>
    <UCard>
      <template #header>
        <h2 class="text-xl font-semibold">
          Bank account
        </h2>
      </template>

      <UEmpty
        v-if="!connection"
        icon="i-lucide-landmark"
        title="No bank connected"
        description="Connect your bank to match incoming payouts with sent invoices"
        :actions="[{ label: 'Connect bank', icon: 'i-lucide-plus', onClick: () => { isOpen = true } }]"
      />

      <div
        v-else
        class="space-y-4"
      >
        <UAlert
          v-if="connection.status === 'pending'"
          color="warning"
          title="Waiting for bank consent"
          description="Finish the connection in the bank window you opened. If it is gone, connect again."
        />
        <UAlert
          v-else-if="connection.status === 'failed'"
          color="error"
          title="Bank connection failed"
          :description="connection.lastError ?? 'Consent was not granted'"
        />
        <UAlert
          v-else-if="!isConnected"
          color="warning"
          title="Bank access is not active"
          :description="`Bank connection status: ${connection.status}. Connect again to refresh it.`"
        />

        <div
          v-if="isConnected"
          class="space-y-3"
        >
          <div>
            <p class="font-medium">
              {{ connection.aspspName }}
            </p>
            <p
              v-if="connection.accessValidUntil"
              class="text-sm text-muted"
            >
              Consent valid until {{ new Date(connection.accessValidUntil).toLocaleDateString() }}
            </p>
          </div>
          <ul class="divide-y divide-default">
            <li
              v-for="account in connection.accounts"
              :key="account.uid ?? account.iban ?? account.name ?? 'account'"
              class="flex items-center justify-between gap-4 py-2 first:pt-0 last:pb-0"
            >
              <span class="font-mono text-sm">{{ account.iban ?? account.name ?? 'Unknown account' }}</span>
              <span class="text-sm text-muted">{{ account.currency }}</span>
            </li>
          </ul>
        </div>

        <SettingsBankTransactions v-if="isConnected" />

        <div class="flex gap-2">
          <UButton
            :label="isConnected ? 'Reconnect' : 'Connect bank'"
            icon="i-lucide-plus"
            @click="isOpen = true"
          />
          <UButton
            label="Disconnect"
            color="error"
            variant="ghost"
            :loading="disconnecting"
            @click="disconnect()"
          />
        </div>
      </div>
    </UCard>

    <SettingsBankConnectModal v-model:open="isOpen" />
  </div>
</template>
