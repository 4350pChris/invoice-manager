import { describe, expect, it } from 'vitest'
import type { ExpenseRecord } from '../../shared/schemas/expenses'
import type { InvoiceRecord } from '../../shared/schemas/invoices'
import { eurQuerySchema, eurReportSchema } from '../../shared/schemas/tax'
import { calculateEur } from '../../server/modules/tax/eur-calculate'

interface InvoiceFixture {
  id: number
  issueDate: string
  netAmountCents: number
  vatAmountCents: number
  grossAmountCents: number
  vatRateBasisPoints: number
  status?: 'paid' | 'draft'
  paymentDate?: string | null
  taxTreatmentText?: string | null
}

function makeInvoice(fixture: InvoiceFixture): InvoiceRecord {
  return {
    id: fixture.id,
    source: 'direct',
    documentId: null,
    business: { name: 'Example Business' },
    client: { name: 'Example Client' },
    currency: 'EUR',
    hourlyRateCents: null,
    vatRateBasisPoints: fixture.vatRateBasisPoints,
    taxTreatmentText: fixture.taxTreatmentText ?? null,
    netAmountCents: fixture.netAmountCents,
    vatAmountCents: fixture.vatAmountCents,
    grossAmountCents: fixture.grossAmountCents,
    year: Number(fixture.issueDate.slice(0, 4)),
    month: Number(fixture.issueDate.slice(5, 7)),
    status: fixture.status ?? 'paid',
    number: `2026/${fixture.id}`,
    issueDate: fixture.issueDate,
    paymentDueDate: '2026-12-31',
    paymentDate: fixture.paymentDate ?? null,
    rows: [],
    clientId: 1
  } as InvoiceRecord
}

interface ExpenseFixture {
  id: number
  category: ExpenseRecord['category']
  issueDate: string
  netAmountCents: number
  vatAmountCents: number
  grossAmountCents: number
  relatedInvoiceId?: number | null
}

function makeExpense(fixture: ExpenseFixture): ExpenseRecord {
  return {
    id: fixture.id,
    documentId: null,
    invoiceNumber: `EXP-${fixture.id}`,
    relatedInvoiceId: fixture.relatedInvoiceId ?? null,
    relatedInvoiceNumber: null,
    issueDate: fixture.issueDate,
    year: Number(fixture.issueDate.slice(0, 4)),
    month: Number(fixture.issueDate.slice(5, 7)),
    feeBaseCents: 0,
    feePercent: 0,
    netAmountCents: fixture.netAmountCents,
    vatAmountCents: fixture.vatAmountCents,
    grossAmountCents: fixture.grossAmountCents,
    category: fixture.category
  }
}

function create2026Fixtures() {
  const invoices = [
    makeInvoice({ id: 1, issueDate: '2026-02-10', paymentDate: '2026-03-01', netAmountCents: 100000, vatAmountCents: 19000, grossAmountCents: 119000, vatRateBasisPoints: 1900 }),
    // Paid but no payment date: falls back to the issue year, with a warning.
    makeInvoice({ id: 2, issueDate: '2026-04-15', netAmountCents: 50000, vatAmountCents: 9500, grossAmountCents: 59500, vatRateBasisPoints: 1900 }),
    // Payment arrived in 2027: not part of the 2026 report.
    makeInvoice({ id: 3, issueDate: '2026-11-20', paymentDate: '2027-01-05', netAmountCents: 20000, vatAmountCents: 3800, grossAmountCents: 23800, vatRateBasisPoints: 1900 }),
    // Zero-rate (Kleinunternehmer era) income, gross into Kz 111.
    makeInvoice({ id: 4, issueDate: '2026-05-30', paymentDate: '2026-06-01', netAmountCents: 30000, vatAmountCents: 0, grossAmountCents: 30000, vatRateBasisPoints: 0 }),
    makeInvoice({ id: 5, issueDate: '2026-07-01', netAmountCents: 999999, vatAmountCents: 189999, grossAmountCents: 1189998, vatRateBasisPoints: 1900, status: 'draft' })
  ]
  const expenses = [
    makeExpense({ id: 1, category: 'platform_fee', issueDate: '2026-03-10', netAmountCents: 3000, vatAmountCents: 570, grossAmountCents: 3570 }),
    // Fee linked to a VAT-free invoice: its VAT is not deductible, so it goes in gross.
    makeExpense({ id: 2, category: 'platform_fee', issueDate: '2026-03-20', netAmountCents: 1000, vatAmountCents: 190, grossAmountCents: 1190, relatedInvoiceId: 4 }),
    makeExpense({ id: 3, category: 'software', issueDate: '2026-08-05', netAmountCents: 2000, vatAmountCents: 380, grossAmountCents: 2380 }),
    makeExpense({ id: 4, category: 'other', issueDate: '2027-02-01', netAmountCents: 5000, vatAmountCents: 0, grossAmountCents: 5000 })
  ]
  return { invoices, expenses }
}

describe('calculateEur', () => {
  it('computes Anlage EÜR Kennzahlen on the cash basis', () => {
    const { invoices, expenses } = create2026Fixtures()
    const report = calculateEur(invoices, expenses, eurQuerySchema.parse({ year: 2026 }))

    expect(eurReportSchema.parse(report)).toEqual(report)
    expect(report.income).toEqual([
      { kz: '111', label: expect.any(String), euros: 300 },
      { kz: '112', label: expect.any(String), euros: 1500 },
      { kz: '140', label: expect.any(String), euros: 285 }
    ])
    expect(report.incomeSumEuros).toBe(2085)
    expect(report.expenses).toEqual([
      { kz: '110', label: expect.any(String), euros: 42 },
      { kz: '228', label: expect.any(String), euros: 20 },
      { kz: '185', label: expect.any(String), euros: 10 }
    ])
    expect(report.expenseSumEuros).toBe(72)
    expect(report.profitEuros).toBe(2013)
    expect(report.warnings).toEqual([
      '1 paid invoices without a payment date counted in their issue year',
      '2 expenses without a linked invoice: input VAT assumed deductible (Kz 185)'
    ])
    expect(report.manualNotes.length).toBeGreaterThan(0)
  })

  it('puts steuerfrei teaching income in Kz 103, not Kz 111', () => {
    const report = calculateEur(
      [
        makeInvoice({ id: 1, issueDate: '2026-05-01', paymentDate: '2026-05-02', netAmountCents: 20000, vatAmountCents: 0, grossAmountCents: 20000, vatRateBasisPoints: 0, taxTreatmentText: 'Steuerfreie Unterrichtsleistung gemäß § 4 Nr. 21 UStG.' }),
        makeInvoice({ id: 2, issueDate: '2026-06-01', paymentDate: '2026-06-02', netAmountCents: 10000, vatAmountCents: 0, grossAmountCents: 10000, vatRateBasisPoints: 0 })
      ],
      [],
      eurQuerySchema.parse({ year: 2026 })
    )

    expect(report.income).toEqual([
      { kz: '111', label: expect.any(String), euros: 100 },
      { kz: '103', label: expect.any(String), euros: 200 }
    ])
    expect(report.incomeSumEuros).toBe(300)
  })

  it('warns when Kz 112 is filled but Kz 140 is empty', () => {
    const report = calculateEur(
      [makeInvoice({ id: 1, issueDate: '2026-05-01', paymentDate: '2026-05-01', netAmountCents: 10000, vatAmountCents: 0, grossAmountCents: 10000, vatRateBasisPoints: 1900 })],
      [],
      eurQuerySchema.parse({ year: 2026 })
    )

    expect(report.income).toEqual([{ kz: '112', label: expect.any(String), euros: 100 }])
    expect(report.warnings).toEqual([
      'Kz 112 is filled but Kz 140 is empty — ELSTER requires Kz 140 (enter 0 if correct)'
    ])
  })

  it('returns an empty report for a year without data', () => {
    const { invoices, expenses } = create2026Fixtures()
    const report = calculateEur(invoices, expenses, eurQuerySchema.parse({ year: 2025 }))

    expect(report).toEqual({
      year: 2025,
      basis: 'cash',
      income: [],
      incomeSumEuros: 0,
      expenses: [],
      expenseSumEuros: 0,
      profitEuros: 0,
      warnings: [],
      manualNotes: expect.any(Array)
    })
  })

  it('validates query parameters', () => {
    expect(eurQuerySchema.parse({ year: '2026' })).toEqual({ year: 2026 })
    expect(eurQuerySchema.safeParse({}).success).toBe(false)
    expect(eurQuerySchema.safeParse({ year: '99' }).success).toBe(false)
  })
})
