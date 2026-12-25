import type { ExpenseRecord } from '../../../shared/schemas/expenses'
import type { InvoiceRecord } from '../../../shared/schemas/invoices'
import type { UstvaQuery, UstvaReport } from '../../../shared/schemas/tax'

// Standard UStVA Kennzahlen per VAT rate (USt 1 A 2026). Standard rates
// carry no tax Kennzahl — ELSTER computes the tax from the rounded euro
// base; taxEuros stays as a check value for Kz 83. Other rates (should not
// occur for a domestic-only business) get no code and end up in the
// warnings list.
const kzByRate: Record<number, { base: string }> = {
  1900: { base: '81' },
  700: { base: '86' }
}

const periodCodes = { 1: '41', 2: '42', 3: '43', 4: '44' } as const

// German commercial rounding: half away from zero (also for corrections).
const roundToEuros = (cents: number) =>
  Math.sign(cents) * Math.round(Math.abs(cents) / 100)

export function calculateUstva(
  invoices: InvoiceRecord[],
  expenses: ExpenseRecord[],
  query: UstvaQuery
): UstvaReport {
  const firstMonth = (query.quarter - 1) * 3 + 1
  const inPeriod = (date: string) => {
    const year = Number(date.slice(0, 4))
    const month = Number(date.slice(5, 7))
    return year === query.year && month >= firstMonth && month < firstMonth + 3
  }

  // Soll basis: the issue date decides the period; drafts are not issued.
  const issued = invoices.filter(invoice =>
    invoice.status !== 'draft' && inPeriod(invoice.issueDate)
  )
  const zeroRate = issued.filter(invoice => invoice.vatRateBasisPoints === 0)
  const rates = [...new Set(issued.map(invoice => invoice.vatRateBasisPoints))]
    .filter(rate => rate !== 0)
    .sort((a, b) => b - a)

  // ponytail: one rescan per rate, O(n²) — fine at quarterly invoice counts.
  const lines = rates.map((rate) => {
    const rateInvoices = issued.filter(invoice => invoice.vatRateBasisPoints === rate)
    return {
      vatRateBasisPoints: rate,
      baseKz: kzByRate[rate]?.base ?? null,
      baseEuros: roundToEuros(rateInvoices.reduce((sum, invoice) => sum + invoice.netAmountCents, 0)),
      taxKz: null,
      taxEuros: roundToEuros(rateInvoices.reduce((sum, invoice) => sum + invoice.vatAmountCents, 0))
    }
  })

  const inputVatEuros = roundToEuros(expenses
    .filter(expense => inPeriod(expense.issueDate))
    .reduce((sum, expense) => sum + expense.vatAmountCents, 0))

  return {
    year: query.year,
    quarter: query.quarter,
    periodCode: periodCodes[query.quarter],
    basis: 'soll',
    lines,
    inputVatEuros,
    // Kz 83 must match Mein ELSTER: the form sums the rounded euro fields.
    balanceEuros: lines.reduce((sum, line) => sum + line.taxEuros, 0) - inputVatEuros,
    excluded: {
      zeroRateInvoiceCount: zeroRate.length,
      zeroRateNetEuros: roundToEuros(zeroRate.reduce((sum, invoice) => sum + invoice.netAmountCents, 0))
    },
    warnings: rates
      .filter(rate => !kzByRate[rate])
      .map(rate => `VAT rate ${rate / 100}% has no standard UStVA Kennzahl — choose the Kz manually`)
  }
}
