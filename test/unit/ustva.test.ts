import { describe, expect, it } from 'vitest'
import type { ExpenseRecord } from '../../shared/schemas/expenses'
import type { InvoiceRecord } from '../../shared/schemas/invoices'
import { ustvaQuerySchema, ustvaReportSchema } from '../../shared/schemas/tax'
import { calculateUstva } from '../../server/modules/tax/ustva-calculate'

const month = (value: number) => String(value).padStart(2, '0')

interface InvoiceFixture {
  id: number
  year: number
  month: number
  netAmountCents: number
  vatAmountCents: number
  vatRateBasisPoints: number
  status?: 'finalized' | 'sent' | 'paid' | 'draft'
}

function makeInvoice(fixture: InvoiceFixture): InvoiceRecord {
  const { status = 'paid' } = fixture
  return {
    id: fixture.id,
    source: 'direct',
    documentId: null,
    business: { name: 'Example Business' },
    client: { name: 'Example Client' },
    currency: 'EUR',
    hourlyRateCents: null,
    vatRateBasisPoints: fixture.vatRateBasisPoints,
    taxTreatmentText: null,
    netAmountCents: fixture.netAmountCents,
    vatAmountCents: fixture.vatAmountCents,
    grossAmountCents: fixture.netAmountCents + fixture.vatAmountCents,
    year: fixture.year,
    month: fixture.month,
    status,
    number: `2026/${fixture.id}`,
    issueDate: `${fixture.year}-${month(fixture.month)}-15`,
    paymentDueDate: '2026-12-31',
    paymentDate: null,
    rows: [],
    clientName: undefined,
    clientId: 1
  } as InvoiceRecord
}

function makeExpense(id: number, year: number, monthValue: number, vatAmountCents: number): ExpenseRecord {
  return {
    id,
    documentId: null,
    invoiceNumber: `EXP-${id}`,
    relatedInvoiceId: null,
    relatedInvoiceNumber: null,
    issueDate: `${year}-${month(monthValue)}-10`,
    year,
    month: monthValue,
    feeBaseCents: 0,
    feePercent: 0,
    netAmountCents: 0,
    vatAmountCents,
    grossAmountCents: vatAmountCents
  }
}

function createQ2Fixtures() {
  const invoices = [
    makeInvoice({ id: 1, year: 2026, month: 4, netAmountCents: 123456, vatAmountCents: 23457, vatRateBasisPoints: 1900 }),
    makeInvoice({ id: 2, year: 2026, month: 5, netAmountCents: 50000, vatAmountCents: 9500, vatRateBasisPoints: 1900 }),
    makeInvoice({ id: 3, year: 2026, month: 6, netAmountCents: 10000, vatAmountCents: 700, vatRateBasisPoints: 700 }),
    makeInvoice({ id: 4, year: 2026, month: 7, netAmountCents: 100000, vatAmountCents: 19000, vatRateBasisPoints: 1900 }),
    makeInvoice({ id: 5, year: 2026, month: 4, netAmountCents: 999999, vatAmountCents: 189999, vatRateBasisPoints: 1900, status: 'draft' }),
    makeInvoice({ id: 6, year: 2026, month: 5, netAmountCents: 40000, vatAmountCents: 0, vatRateBasisPoints: 0 })
  ]
  const expenses = [
    makeExpense(1, 2026, 4, 570),
    makeExpense(2, 2026, 6, 950),
    makeExpense(3, 2026, 3, 999)
  ]
  return { invoices, expenses }
}

describe('calculateUstva', () => {
  it('computes UStVA Kennzahlen for a quarter on the Soll basis', () => {
    const { invoices, expenses } = createQ2Fixtures()
    const report = calculateUstva(invoices, expenses, ustvaQuerySchema.parse({ year: 2026, quarter: 2 }))

    expect(ustvaReportSchema.parse(report)).toEqual(report)
    expect(report.periodCode).toBe('42')
    expect(report.lines).toEqual([
      {
        vatRateBasisPoints: 1900,
        baseKz: '81',
        baseEuros: 1735,
        taxKz: null,
        taxEuros: 330
      },
      {
        vatRateBasisPoints: 700,
        baseKz: '86',
        baseEuros: 100,
        taxKz: null,
        taxEuros: 7
      }
    ])
    expect(report.inputVatEuros).toBe(15)
    // Matches Mein ELSTER: the form sums the rounded euro fields (330 + 7 - 15).
    expect(report.balanceEuros).toBe(322)
    expect(report.excluded).toEqual({ zeroRateInvoiceCount: 1, zeroRateNetEuros: 400 })
    expect(report.warnings).toEqual([])
  })

  it('flags rates without standard Kennzahlen and assigns no Kz', () => {
    const report = calculateUstva(
      [makeInvoice({ id: 1, year: 2026, month: 2, netAmountCents: 10000, vatAmountCents: 550, vatRateBasisPoints: 550 })],
      [],
      ustvaQuerySchema.parse({ year: 2026, quarter: 1 })
    )

    expect(report.lines).toEqual([{
      vatRateBasisPoints: 550,
      baseKz: null,
      baseEuros: 100,
      taxKz: null,
      taxEuros: 6
    }])
    expect(report.warnings).toEqual([
      'VAT rate 5.5% has no standard UStVA Kennzahl — choose the Kz manually'
    ])
  })

  it('returns empty values for a period without data', () => {
    const report = calculateUstva([], [], ustvaQuerySchema.parse({ year: 2026, quarter: 1 }))

    expect(report).toEqual({
      year: 2026,
      quarter: 1,
      periodCode: '41',
      basis: 'soll',
      lines: [],
      inputVatEuros: 0,
      balanceEuros: 0,
      excluded: { zeroRateInvoiceCount: 0, zeroRateNetEuros: 0 },
      warnings: []
    })
  })

  it('validates query parameters', () => {
    expect(ustvaQuerySchema.parse({ year: '2026', quarter: '2' })).toEqual({ year: 2026, quarter: 2 })
    expect(ustvaQuerySchema.safeParse({ quarter: 2 }).success).toBe(false)
    expect(ustvaQuerySchema.safeParse({ year: 2026, quarter: 5 }).success).toBe(false)
    expect(ustvaQuerySchema.safeParse({ year: 2026, quarter: 0 }).success).toBe(false)
    expect(ustvaQuerySchema.safeParse({ year: '99', quarter: 2 }).success).toBe(false)
  })
})
