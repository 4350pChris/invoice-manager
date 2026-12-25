<script setup lang="ts">
definePageMeta({ title: 'Tax' })

const now = new Date()
const year = ref(now.getFullYear())
const quarter = ref(Math.floor(now.getMonth() / 3) + 1)

const { data: ustva, status: ustvaStatus } = await useFetch('/api/tax/ustva', {
  query: { year, quarter },
  watch: [year, quarter]
})

const { data: eur, status: eurStatus } = await useFetch('/api/tax/eur', {
  query: { year },
  watch: [year]
})

const years = Array.from({ length: 5 }, (_, i) => now.getFullYear() - 4 + i)

const tableColumns = [
  { accessorKey: 'kz', header: 'Kz' },
  { accessorKey: 'label', header: 'Description' },
  { accessorKey: 'euros', header: 'EUR', meta: { class: { td: 'text-right', th: 'text-right' } } }
]

// Copy-friendly rows for Mein ELSTER: Kz | label | whole euros.
const ustvaRows = computed(() => {
  const result = ustva.value
  if (!result) {
    return []
  }
  const rateLabel = (bps: number) => `${bps / 100} %`
  const lineRows = result.lines.flatMap(line => [
    line.baseKz && { kz: line.baseKz, label: `Umsatz ${rateLabel(line.vatRateBasisPoints)}`, euros: line.baseEuros },
    line.taxKz && { kz: line.taxKz, label: `Umsatzsteuer ${rateLabel(line.vatRateBasisPoints)}`, euros: line.taxEuros }
  ]).filter(row => row !== null)
  return [
    ...lineRows,
    ...(result.excluded.zeroRateNetEuros > 0
      ? [{ kz: '48', label: 'Steuerfreie Umsätze (brutto)', euros: result.excluded.zeroRateNetEuros }]
      : []),
    { kz: '66', label: 'Vorsteuer', euros: result.inputVatEuros },
    { kz: '83', label: 'Zahllast', euros: result.balanceEuros }
  ]
})
</script>

<template>
  <div class="space-y-6">
    <div class="flex gap-2 items-center">
      <USelect
        v-model="year"
        :items="years"
        class="w-32"
      />
    </div>

    <section class="space-y-4">
      <div class="flex gap-2 items-center">
        <h2 class="text-lg font-semibold">
          UStVA
        </h2>
        <USelect
          v-model="quarter"
          :items="[1, 2, 3, 4]"
          class="w-24"
        />
      </div>

      <UAlert
        v-if="ustvaStatus === 'error' || !ustva"
        color="error"
        title="Could not load UStVA report"
      />
      <template v-else>
        <UAlert
          v-for="warning in ustva.warnings"
          :key="warning"
          color="warning"
          :title="warning"
        />
        <UAlert
          v-if="ustva.excluded.zeroRateInvoiceCount > 0"
          color="neutral"
          :title="`${ustva.excluded.zeroRateInvoiceCount} VAT-free invoice(s) — reported under Kz 48 (steuerfreie Umsätze ohne Vorsteuerabzug)`"
        />

        <UTable
          :data="ustvaRows"
          :columns="tableColumns"
        />

        <p class="text-sm text-muted">
          Period {{ ustva.periodCode }} · Soll basis (invoice dates).
          Copy the euro values into <a
            href="https://www.elster.de"
            target="_blank"
            rel="noopener"
            class="underline"
          >Mein ELSTER</a>.
        </p>
      </template>
    </section>

    <section class="space-y-4">
      <h2 class="text-lg font-semibold">
        EÜR {{ eur?.year ?? year }}
      </h2>

      <UAlert
        v-if="eurStatus === 'error' || !eur"
        color="error"
        title="Could not load EÜR report"
      />
      <template v-else>
        <ul
          v-if="eur.warnings.length"
          class="text-sm text-muted space-y-1"
        >
          <li
            v-for="warning in eur.warnings"
            :key="warning"
            class="flex gap-2 items-start"
          >
            <UIcon
              name="i-lucide-alert-triangle"
              class="size-4 shrink-0 text-warning"
            />
            {{ warning }}
          </li>
        </ul>
        <ul class="text-sm text-muted space-y-1">
          <li
            v-for="note in eur.manualNotes"
            :key="note"
            class="flex gap-2 items-start"
          >
            <UIcon
              name="i-lucide-pencil"
              class="size-4 shrink-0"
            />
            {{ note }}
          </li>
        </ul>
        <div>
          <h3 class="font-semibold">
            Income
          </h3>
          <UTable
            :data="eur.income"
            :columns="tableColumns"
          />
        </div>
        <div>
          <h3 class="font-semibold">
            Expenses
          </h3>
          <UTable
            :data="eur.expenses"
            :columns="tableColumns"
          />
        </div>

        <p class="text-sm text-muted">
          Income €{{ eur.incomeSumEuros }} − expenses €{{ eur.expenseSumEuros }}
          = profit <strong>€{{ eur.profitEuros }}</strong> (Kz 219, steuerpflichtiger Gewinn).
          Cash basis (payment dates). Kennzahlen are stable across form years;
          printed line numbers differ (2025 vs 2026 forms).
        </p>
      </template>
    </section>
  </div>
</template>
