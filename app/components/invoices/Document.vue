<script setup lang="ts">
import { today } from '@internationalized/date'
import { computed } from 'vue'
import type { Invoice } from '#shared/schemas/invoices'

const { invoice } = defineProps<{ invoice: Invoice }>()

const currency = new Intl.NumberFormat('de-DE', {
  style: 'currency',
  currency: 'EUR',
  useGrouping: false
})
const formatAmount = (cents: number) => currency.format(cents / 100)
const issueDate = computed(() => (invoice.status === 'draft' ? today('Europe/Berlin').toString() : invoice.issueDate).split('-').reverse().join('.'))
const billingPeriod = computed(() => new Intl.DateTimeFormat('de-DE', {
  month: 'long',
  year: 'numeric',
  timeZone: 'UTC'
}).format(new Date(Date.UTC(invoice.billingPeriod.year, invoice.billingPeriod.month - 1))))
</script>

<template>
  <!-- eslint-disable better-tailwindcss/no-unknown-classes -->
  <article
    class="invoice-document"
    lang="de"
  >
    <header class="invoice-header">
      <div class="sender-name">
        {{ invoice.business.name }}
      </div>
      <div>
        {{ invoice.business.address.street }}<br>
        {{ invoice.business.address.postalCode }} {{ invoice.business.address.city }}
      </div>
      <div>
        <strong>{{ invoice.client.name }}</strong><br>
        {{ invoice.client.address.street }}<br>
        {{ invoice.client.address.postalCode }} {{ invoice.client.address.city }}<br>
        {{ invoice.client.address.country }}
      </div>
      <div>
        Tel: {{ invoice.business.phone }}<br>
        E-Mail: <a :href="`mailto:${invoice.business.email}`">{{ invoice.business.email }}</a>
        <p>
          Steuernummer: {{ invoice.business.taxNumber }}<br>
          Rechnungsnummer: {{ invoice.status === 'draft' ? 'Entwurf' : invoice.number }}
        </p>
      </div>
    </header>

    <p class="issue-date">
      {{ invoice.business.issueLocation }}, den {{ issueDate }}
    </p>
    <h1>Rechnung für {{ billingPeriod }}</h1>
    <p>Sehr geehrte Damen und Herren,</p>
    <p>im Folgenden die Leistungen, die ich für o.g. Zeitraum in Rechnung stelle.</p>

    <table>
      <colgroup>
        <col style="width: 21%">
        <col style="width: 12%">
        <col style="width: 10%">
        <col style="width: 25%">
        <col style="width: 15%">
        <col style="width: 17%">
      </colgroup>
      <thead>
        <tr>
          <th>Projekt</th>
          <th>Stunden</th>
          <th>Minuten</th>
          <th>Tätigkeit</th>
          <th>Stundensatz</th>
          <th>Vergütung</th>
        </tr>
      </thead>
      <tbody>
        <tr
          v-for="row in invoice.rows"
          :key="row.projectId"
        >
          <th scope="row">
            {{ row.projectName }}
          </th>
          <td>{{ Math.floor(row.durationMinutes / 60) }}</td>
          <td>{{ row.durationMinutes % 60 }}</td>
          <td>{{ row.description }}</td>
          <td>{{ invoice.hourlyRateCents === null ? '—' : formatAmount(invoice.hourlyRateCents) }}</td>
          <td>{{ formatAmount(row.netAmountCents) }}</td>
        </tr>
      </tbody>
      <tbody class="totals">
        <tr>
          <th colspan="3" />
          <th
            colspan="2"
            scope="row"
          >
            Nettobetrag
          </th>
          <td>{{ formatAmount(invoice.netAmountCents) }}</td>
        </tr>
        <tr>
          <th colspan="3" />
          <th
            colspan="2"
            scope="row"
          >
            Zzgl. Umsatzsteuer ({{ invoice.vatRateBasisPoints / 100 }}%)
          </th>
          <td>{{ formatAmount(invoice.vatAmountCents) }}</td>
        </tr>
        <tr class="gross-amount">
          <th colspan="3" />
          <th
            colspan="2"
            scope="row"
          >
            Bruttobetrag
          </th>
          <td>{{ formatAmount(invoice.grossAmountCents) }}</td>
        </tr>
      </tbody>
    </table>

    <section class="payment">
      <p>Der Rechnungsbetrag ist innerhalb von {{ invoice.business.paymentTermDays }} Tagen auf folgendes Konto zu überweisen.</p>
      <p class="bank-details">
        {{ invoice.business.bankName }}<br>
        IBAN: {{ invoice.business.iban }}<br>
        BIC: {{ invoice.business.bic }}
      </p>
      <p>Mit freundlichen Grüßen</p>
    </section>
  </article>
</template>

<style scoped>
.invoice-document {
  box-sizing: border-box;
  width: 210mm;
  min-height: 297mm;
  padding: 20mm;
  background: white;
  color: black;
  font: 10.5pt/1.2 Arial, sans-serif;
}

.invoice-header {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  font-size: 12pt;
  line-height: 1.3;
}

.invoice-header > div {
  padding: 1mm;
  overflow-wrap: anywhere;
}

.invoice-header > div:nth-child(even) {
  border-left: 1px solid #8da7c3;
}

.invoice-header > div:nth-child(-n + 2) {
  border-bottom: 1px solid #8da7c3;
}

.invoice-header p {
  margin: 4mm 0 0;
}

.invoice-header a {
  color: #0000ee;
  text-decoration: underline;
}

.sender-name {
  font-size: 18pt;
}

.issue-date {
  margin: 10mm 0 6mm;
  text-align: right;
}

h1 {
  margin: 0 0 12mm;
  font-size: 18pt;
  font-weight: bold;
}

p {
  margin: 0 0 5mm;
}

table {
  width: 100%;
  table-layout: fixed;
  border-collapse: collapse;
  margin-top: 6mm;
  text-align: left;
}

th,
td {
  padding: 1.3mm;
  vertical-align: top;
  overflow-wrap: anywhere;
}

th {
  font-weight: bold;
}

thead {
  border-bottom: 1px solid black;
}

tr {
  break-inside: avoid;
}

.totals {
  font-weight: bold;
  break-inside: avoid;
}

.totals tr:first-child > * {
  padding-top: 8mm;
}

.gross-amount {
  border-block: 1px solid black;
}

.payment {
  margin-top: 21mm;
  break-inside: avoid;
}

.bank-details {
  margin-bottom: 9mm;
  font-family: monospace;
}

@page {
  size: A4;
  margin: 20mm;

  @bottom-center {
    content: counter(page);
    font: 10.5pt Arial, sans-serif;
    vertical-align: top;
  }
}

@media print {
  .invoice-document {
    width: auto;
    min-height: 0;
    padding: 0;
  }
}
</style>
