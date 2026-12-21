<script setup lang="ts">
import type { Invoice } from '#shared/schemas/invoices'

const { invoice } = defineProps<{ invoice: Invoice }>()

const dateFormat = new Intl.DateTimeFormat('de-DE', {
  day: '2-digit',
  month: '2-digit',
  year: 'numeric',
  timeZone: 'Europe/Berlin'
})
const timeFormat = new Intl.DateTimeFormat('de-DE', {
  hour: '2-digit',
  minute: '2-digit',
  second: '2-digit',
  timeZone: 'Europe/Berlin'
})
const billingPeriod = computed(() => new Intl.DateTimeFormat('de-DE', {
  month: 'long',
  year: 'numeric',
  timeZone: 'UTC'
}).format(new Date(Date.UTC(invoice.billingPeriod.year, invoice.billingPeriod.month - 1))))

const entries = computed(() => invoice.rows.flatMap(row =>
  row.timeEntries.map(entry => ({ ...entry, projectName: row.projectName }))
).sort((a, b) => Date.parse(a.start) - Date.parse(b.start)))

const totalDuration = computed(() => entries.value.reduce((sum, entry) => sum + entry.durationSeconds, 0))

function formatDuration(seconds: number) {
  const hours = Math.floor(seconds / 3600)
  const minutes = Math.floor(seconds % 3600 / 60)
  return [hours, minutes, seconds % 60].map(value => String(value).padStart(2, '0')).join(':')
}
</script>

<template>
  <!-- eslint-disable better-tailwindcss/no-unknown-classes -->
  <article
    class="work-report"
    lang="de"
  >
    <h1>Tätigkeitsnachweis für {{ billingPeriod }}</h1>
    <p>{{ invoice.client.name }}</p>

    <table>
      <colgroup>
        <col style="width: 12%">
        <col style="width: 10%">
        <col style="width: 10%">
        <col style="width: 15%">
        <col style="width: 17%">
        <col style="width: 25%">
        <col style="width: 11%">
      </colgroup>
      <thead>
        <tr>
          <th>Datum</th>
          <th>Beginn</th>
          <th>Ende</th>
          <th>Projekt</th>
          <th>Aufgabe</th>
          <th>Beschreibung</th>
          <th>Dauer</th>
        </tr>
      </thead>
      <tbody>
        <tr
          v-for="entry in entries"
          :key="entry.id"
        >
          <td>{{ dateFormat.format(new Date(entry.start)) }}</td>
          <td>{{ timeFormat.format(new Date(entry.start)) }}</td>
          <td>{{ timeFormat.format(new Date(entry.end)) }}</td>
          <td>{{ entry.projectName }}</td>
          <td>{{ entry.taskName ?? '—' }}</td>
          <td>{{ entry.description ?? '—' }}</td>
          <td>{{ formatDuration(entry.durationSeconds) }}</td>
        </tr>
      </tbody>
      <tbody class="report-total">
        <tr>
          <th
            colspan="6"
            scope="row"
          >
            Gesamtdauer
          </th>
          <td>{{ formatDuration(totalDuration) }}</td>
        </tr>
      </tbody>
    </table>
  </article>
</template>

<style scoped>
.work-report {
  box-sizing: border-box;
  width: 210mm;
  min-height: 297mm;
  padding: 20mm;
  background: white;
  color: black;
  font: 10pt/1.3 Arial, sans-serif;
}

h1 {
  margin: 0 0 4mm;
  font-size: 18pt;
  font-weight: bold;
}

table {
  width: 100%;
  table-layout: fixed;
  border-collapse: collapse;
  margin-top: 8mm;
  text-align: left;
}

th,
td {
  padding: 1.5mm 1mm;
  vertical-align: top;
  overflow-wrap: anywhere;
}

th {
  font-weight: bold;
}

thead,
tbody tr {
  border-bottom: 1px solid #ccc;
}

tr {
  break-inside: avoid;
}

.report-total {
  font-weight: bold;
  break-inside: avoid;
  border-top: 1px solid black;
}

@media print {
  .work-report {
    width: auto;
    min-height: 0;
    padding: 0;
    break-before: page;
  }
}
</style>
