<script setup lang="ts">
// Unmatched incoming payments with the sent invoices of the same amount.
// The component only mounts while the bank connection is authorized, so the
// fetch runs on mount.
const transactions = useFetch('/api/bank/transactions')
const unmatched = computed(() => transactions.data.value?.transactions ?? [])

// Types come from the API route; the backend stays the single source.
type Entry = NonNullable<typeof transactions.data.value>['transactions'][number]
type Candidate = Entry['candidates'][number]

const applyOpen = ref(false)
const selected = ref<{ entry: Entry, candidate: Candidate } | null>(null)
const paymentDate = ref('')

function openApply(entry: Entry, candidate: Candidate) {
  selected.value = { entry, candidate }
  // The payout date defaults to the day the money arrived.
  paymentDate.value = entry.transaction.bookingDate
  applyOpen.value = true
}

// Applying a suggestion pays the invoice through the normal payment flow.
const { execute: apply, loading: applying } = useMutation(async () => {
  const { candidate } = selected.value!
  await $fetch(`/api/invoices/${candidate.id}/pay`, {
    method: 'POST',
    body: { paymentDate: paymentDate.value }
  })
  applyOpen.value = false
  await transactions.execute()
}, {
  success: 'Invoice marked as paid',
  error: 'Could not mark the invoice as paid'
})

const { execute: ignore, loading: ignoring } = useMutation(async (externalId: string) => {
  await $fetch('/api/bank/transactions/ignore', { method: 'POST', body: { externalId } })
  await transactions.execute()
}, {
  success: 'Transaction ignored',
  error: 'Could not ignore the transaction'
})
</script>

<template>
  <div class="space-y-2 border-t border-default pt-4">
    <div class="flex items-center justify-between gap-4">
      <h3 class="font-medium">
        Incoming payments
      </h3>
      <UButton
        label="Refresh"
        icon="i-lucide-refresh-cw"
        variant="ghost"
        size="xs"
        :loading="transactions.status.value === 'pending'"
        @click="transactions.execute()"
      />
    </div>
    <UEmpty
      v-if="unmatched.length === 0"
      title="No unmatched payments"
      description="Fetch transactions to look for invoice payouts"
    />
    <ul
      v-else
      class="divide-y divide-default"
    >
      <li
        v-for="entry in unmatched"
        :key="entry.transaction.externalId"
        class="space-y-2 py-3 first:pt-0 last:pb-0"
      >
        <div class="flex items-start justify-between gap-4">
          <div>
            <p class="text-sm font-medium">
              {{ formatAmount(entry.transaction.amountCents) }}
              <span class="font-normal text-muted">· {{ entry.transaction.bookingDate }}</span>
            </p>
            <p class="text-sm text-muted">
              {{ entry.transaction.debtorName ?? entry.transaction.debtorIban ?? 'Unknown sender' }}
            </p>
            <p
              v-if="entry.transaction.description"
              class="text-xs text-muted"
            >
              {{ entry.transaction.description }}
            </p>
          </div>
          <UButton
            label="Ignore"
            variant="ghost"
            size="xs"
            :loading="ignoring"
            @click="ignore(entry.transaction.externalId)"
          />
        </div>
        <div
          v-if="entry.candidates.length"
          class="flex flex-wrap gap-2"
        >
          <UButton
            v-for="candidate in entry.candidates"
            :key="candidate.id"
            size="xs"
            variant="subtle"
            :label="`Mark ${candidate.number ?? `#${candidate.id}`} paid · ${formatAmount(candidate.expectedPayoutCents)}`"
            @click="openApply(entry, candidate)"
          />
        </div>
        <p
          v-else
          class="text-xs text-muted"
        >
          No sent invoice matches this amount
        </p>
      </li>
    </ul>

    <UModal
      v-model:open="applyOpen"
      title="Confirm payment"
    >
      <template #body>
        <div
          v-if="selected"
          class="space-y-4"
        >
          <p class="text-sm">
            Mark
            <span class="font-medium">{{ selected.candidate.number ?? `#${selected.candidate.id}` }}</span>
            as paid with {{ formatAmount(selected.entry.transaction.amountCents) }} received on
            {{ selected.entry.transaction.bookingDate }}?
          </p>
          <UFormField label="Payment date">
            <UInput
              v-model="paymentDate"
              type="date"
              class="w-full"
            />
          </UFormField>
          <UButton
            label="Mark as paid"
            :loading="applying"
            @click="apply()"
          />
        </div>
      </template>
    </UModal>
  </div>
</template>
