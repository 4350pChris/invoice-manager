import type { expenseCategories, ExpenseRecord } from '../../../shared/schemas/expenses'
import type { InvoiceRecord } from '../../../shared/schemas/invoices'
import type { EurKzRow, EurQuery, EurReport } from '../../../shared/schemas/tax'

type EurCategory = typeof expenseCategories[number]
type PaidInvoice = Extract<InvoiceRecord, { paymentDate: string | null }>

// Category → EÜR Kennzahl. Printed line numbers shift between form years,
// but the 3-digit Kz stay stable.
const kzByCategory: Record<EurCategory, { kz: string, label: string }> = {
  platform_fee: { kz: '110', label: 'Bezogene Fremdleistungen' },
  software: { kz: '228', label: 'Laufende EDV-Kosten' },
  telecom: { kz: '280', label: 'Telekommunikation' },
  travel: { kz: '221', label: 'Übernachtungs- und Reisenebenkosten' },
  office: { kz: '229', label: 'Arbeitsmittel (auch Verbrauchsmaterial, Bürobedarf, Porto)' },
  equipment: { kz: '132', label: 'Geringwertige Wirtschaftsgüter bis 800 € netto' },
  other: { kz: '183', label: 'Übrige Betriebsausgaben (unbeschränkt abziehbar)' }
}

// Form order of the printed lines, for a stable row layout.
const rowOrder = ['110', '132', '280', '221', '228', '229', '185', '183']

const manualNotes = [
  'Kz 186 (paid USt to the Finanzamt): enter from your bank payments — the 10-day rule applies.',
  'Kz 141 (USt refunded by the Finanzamt): enter manually — the 10-day rule applies.',
  'Kz 122/123 (Entnahmen/Einlagen): draws and deposits, enter manually.',
  'Hardware over 800 € net needs depreciation (Anlage AVEÜR) — enter manually.',
  'Private health and pension insurance is not a business expense (Vorsorgeaufwand).'
]

// German commercial rounding: half away from zero (also for corrections).
const roundToEuros = (cents: number) =>
  Math.sign(cents) * Math.round(Math.abs(cents) / 100)

export function calculateEur(
  invoices: InvoiceRecord[],
  expenses: ExpenseRecord[],
  query: EurQuery
): EurReport {
  const yearString = String(query.year)

  // EÜR is cash-based (§ 11 EStG): income counts when the payment arrives.
  const isPaidInYear = (invoice: InvoiceRecord): invoice is PaidInvoice =>
    invoice.status === 'paid'
    // ponytail: legacy paid invoices without a payment date count in their issue year.
    && (invoice.paymentDate ?? invoice.issueDate).slice(0, 4) === yearString
  const paidInYear = invoices.filter(isPaidInYear)
  const withoutPaymentDate = paidInYear.filter(invoice => !invoice.paymentDate).length

  const zeroRate = paidInYear.filter(invoice => invoice.vatRateBasisPoints === 0)
  // § 4 exemptions (e.g. teaching) are steuerfrei income, not Kleinunternehmer
  // income — the tax treatment text tells the two apart.
  const exempt = zeroRate.filter(invoice => /steuerfrei/i.test(invoice.taxTreatmentText ?? ''))
  const kleinunternehmer = zeroRate.filter(invoice => !/steuerfrei/i.test(invoice.taxTreatmentText ?? ''))
  const taxed = paidInYear.filter(invoice => invoice.vatRateBasisPoints > 0)

  const income = [
    { kz: '111', label: 'Einnahmen bei Anwendung der Kleinunternehmerregelung (brutto)', euros: roundToEuros(kleinunternehmer.reduce((sum, invoice) => sum + invoice.grossAmountCents, 0)) },
    { kz: '112', label: 'Umsätze nach § 19 Abs. 1 UStG (netto)', euros: roundToEuros(taxed.reduce((sum, invoice) => sum + invoice.netAmountCents, 0)) },
    { kz: '103', label: 'Steuerfreie Umsätze ohne Vorsteuerabzug (brutto)', euros: roundToEuros(exempt.reduce((sum, invoice) => sum + invoice.grossAmountCents, 0)) },
    { kz: '140', label: 'Vereinnahmte Umsatzsteuer', euros: roundToEuros(taxed.reduce((sum, invoice) => sum + invoice.vatAmountCents, 0)) }
  ].filter(row => row.euros !== 0)

  // ponytail: the expense issue date stands in for the payment date (§ 11 EStG).
  const inYear = expenses.filter(expense => expense.issueDate.slice(0, 4) === yearString)
  const invoiceById = new Map(invoices.map(invoice => [invoice.id, invoice]))
  // Input VAT is not deductible when the expense belongs to a VAT-free invoice (§ 15 Abs. 2 UStG).
  const isDeductible = (expense: ExpenseRecord) => {
    const invoice = expense.relatedInvoiceId === null ? undefined : invoiceById.get(expense.relatedInvoiceId)
    return !invoice || invoice.vatRateBasisPoints > 0
  }
  const assumedDeductible = inYear.filter(expense =>
    !expense.relatedInvoiceId && expense.vatAmountCents > 0 && isDeductible(expense)
  ).length

  // Deductible VAT expenses go in net, the VAT lands in Kz 185; non-deductible
  // ones go in gross. Either way the total expense is net + VAT.
  const categoryRows: EurKzRow[] = (Object.keys(kzByCategory) as EurCategory[]).map((category) => {
    const categoryExpenses = inYear.filter(expense => expense.category === category)
    return {
      kz: kzByCategory[category].kz,
      label: kzByCategory[category].label,
      euros: roundToEuros(categoryExpenses.reduce((sum, expense) =>
        sum + (isDeductible(expense) ? expense.netAmountCents : expense.grossAmountCents), 0))
    }
  })
  const vorsteuerRow: EurKzRow = {
    kz: '185',
    label: 'Gezahlte Vorsteuerbeträge',
    euros: roundToEuros(inYear.filter(isDeductible).reduce((sum, expense) => sum + expense.vatAmountCents, 0))
  }
  const expensesRows = [...categoryRows, vorsteuerRow]
    .filter(row => row.euros !== 0)
    .sort((a, b) => rowOrder.indexOf(a.kz) - rowOrder.indexOf(b.kz))

  const incomeSumEuros = income.reduce((sum, row) => sum + row.euros, 0)
  const expenseSumEuros = expensesRows.reduce((sum, row) => sum + row.euros, 0)
  const warnings = [
    withoutPaymentDate > 0
      ? `${withoutPaymentDate} paid invoices without a payment date counted in their issue year`
      : null,
    assumedDeductible > 0
      ? `${assumedDeductible} expenses without a linked invoice: input VAT assumed deductible (Kz 185)`
      : null,
    income.some(row => row.kz === '112') && !income.some(row => row.kz === '140')
      ? 'Kz 112 is filled but Kz 140 is empty — ELSTER requires Kz 140 (enter 0 if correct)'
      : null
  ].filter((warning): warning is string => warning !== null)

  return {
    year: query.year,
    basis: 'cash',
    income,
    incomeSumEuros,
    expenses: expensesRows,
    expenseSumEuros,
    profitEuros: incomeSumEuros - expenseSumEuros,
    warnings,
    manualNotes
  }
}
