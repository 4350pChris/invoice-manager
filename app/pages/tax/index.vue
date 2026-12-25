<script setup lang="ts">
definePageMeta({ title: 'Tax' })

const now = new Date()
const year = ref(now.getFullYear())
const quarter = ref(Math.floor(now.getMonth() / 3) + 1)

const { data: report, status } = await useFetch('/api/tax/ustva', {
  query: { year, quarter },
  watch: [year, quarter]
})

const years = Array.from({ length: 5 }, (_, i) => now.getFullYear() - 4 + i)

// Copy-friendly rows for Mein ELSTER: Kz | label | whole euros.
const rows = computed(() => {
  const result = report.value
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
      <USelect
        v-model="quarter"
        :items="[1, 2, 3, 4]"
        class="w-32"
      />
    </div>

    <UAlert
      v-if="status === 'error' || !report"
      color="error"
      title="Could not load UStVA report"
    />
    <template v-else>
      <UAlert
        v-for="warning in report.warnings"
        :key="warning"
        color="warning"
        :title="warning"
      />
      <UAlert
        v-if="report.excluded.zeroRateInvoiceCount > 0"
        color="neutral"
        :title="`${report.excluded.zeroRateInvoiceCount} VAT-free invoice(s), €${report.excluded.zeroRateNetEuros} — not part of the UStVA Kennzahlen`"
      />

      <UTable
        :data="rows"
        :columns="[{ accessorKey: 'kz', header: 'Kz' }, { accessorKey: 'label', header: 'Description' }, { accessorKey: 'euros', header: 'EUR' }]"
      />

      <p class="text-sm text-muted">
        Period {{ report.periodCode }} · {{ report.year }} Q{{ report.quarter }} · Soll basis (invoice dates).
        Copy the euro values into <a
          href="https://www.elster.de"
          target="_blank"
          rel="noopener"
          class="underline"
        >Mein ELSTER</a>.
      </p>
    </template>
  </div>
</template>
