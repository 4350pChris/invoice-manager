<script setup lang="ts">
interface BankAccount {
  uid: string | null
  iban: string | null
  name: string | null
  currency: string
}

interface BankConnection {
  status: 'pending' | 'authorized' | 'expired' | 'revoked' | 'failed'
  aspspName: string
  accounts: BankAccount[]
  accessValidUntil: string | null
  lastSyncedAt: string | null
  lastError: string | null
}

const status = useFetch('/api/bank/status', { default: () => ({ connection: null as BankConnection | null }) })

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
const aspsps = useLazyFetch('/api/bank/aspsps', { immediate: false })
const selectedAspsp = ref('')

watch(isOpen, (open) => {
  if (open) {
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

const { execute: disconnect, loading: disconnecting } = useMutation(async () => {
  await $fetch('/api/bank', { method: 'DELETE' })
  await status.refresh()
}, {
  success: 'Bank disconnected',
  error: 'Could not disconnect the bank'
})

const { execute: fetchTransactions, loading: fetchingTransactions } = useMutation(async () => {
  await $fetch('/api/bank/sync', { method: 'POST' })
  await status.refresh()
}, {
  success: 'Transactions fetched',
  error: 'Could not fetch transactions'
})

const connection = computed(() => status.data.value?.connection ?? null)
const isConnected = computed(() => connection.value?.status === 'authorized')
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
      >
        <UButton
          label="Connect bank"
          icon="i-lucide-plus"
          @click="isOpen = true"
        />
      </UEmpty>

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
            <p
              v-if="connection.lastSyncedAt"
              class="text-sm text-muted"
            >
              Last fetched {{ new Date(connection.lastSyncedAt).toLocaleString() }}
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

        <div class="flex gap-2">
          <UButton
            v-if="isConnected"
            label="Fetch transactions"
            icon="i-lucide-refresh-cw"
            variant="ghost"
            :loading="fetchingTransactions"
            @click="fetchTransactions()"
          />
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

    <UModal
      v-model:open="isOpen"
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
  </div>
</template>
