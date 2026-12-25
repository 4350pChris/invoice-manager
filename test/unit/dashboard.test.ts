import { describe, expect, it } from 'vitest'
import { dashboardQuerySchema, dashboardResponseSchema } from '../../shared/schemas/dashboard'
import type { ExpenseRecord } from '../../shared/schemas/expenses'
import type { InvoiceRecord } from '../../shared/schemas/invoices'
import { calculateDashboard } from '../../server/modules/dashboard/calculate'

const address = {
  street: 'Example Street 1',
  postalCode: '12345',
  city: 'Example City',
  country: 'Germany'
}

interface InvoiceFixture {
  id: number
  source: 'solidtime' | 'direct' | 'junico'
  status: 'draft' | 'finalized' | 'sent' | 'paid'
  clientId: number
  year: number
  month: number
  netAmountCents: number
  vatAmountCents: number
  grossAmountCents: number
  vatRateBasisPoints: number
  number?: string | null
  paymentDate?: string | null
  rows?: InvoiceRecord['rows']
}

function makeInvoice(fixture: InvoiceFixture): InvoiceRecord {
  return {
    ...fixture,
    number: fixture.number === undefined ? `INV-${fixture.id}` : fixture.number,
    paymentDate: fixture.paymentDate ?? null,
    rows: fixture.rows ?? [],
    business: { name: 'Example Business', address },
    client: { name: `Snapshot ${fixture.clientId}`, address },
    currency: 'EUR',
    hourlyRateCents: null,
    taxTreatmentText: null,
    issueDate: '2026-12-01',
    paymentDueDate: null,
    documentId: null
  } as InvoiceRecord
}

interface ExpenseFixture {
  id: number
  year: number
  month: number
  netAmountCents: number
  vatAmountCents: number
  grossAmountCents: number
  relatedInvoiceId?: number | null
  relatedInvoiceNumber?: string | null
}

function makeExpense(fixture: ExpenseFixture): ExpenseRecord {
  return {
    id: fixture.id,
    documentId: null,
    invoiceNumber: `FEE-${fixture.id}`,
    relatedInvoiceId: fixture.relatedInvoiceId ?? null,
    relatedInvoiceNumber: fixture.relatedInvoiceNumber ?? null,
    issueDate: '2026-12-01',
    year: fixture.year,
    month: fixture.month,
    feeBaseCents: 0,
    feePercent: 10,
    netAmountCents: fixture.netAmountCents,
    vatAmountCents: fixture.vatAmountCents,
    grossAmountCents: fixture.grossAmountCents
  }
}

function workRow(projectId: string, durationSeconds: number): InvoiceRecord['rows'][number] {
  return {
    projectId,
    projectName: `Project ${projectId}`,
    durationSeconds,
    durationMinutes: Math.round(durationSeconds / 60),
    netAmountCents: 1000,
    timeEntries: []
  }
}

function createFixtures() {
  const invoices = [
    makeInvoice({
      id: 1,
      source: 'direct',
      status: 'paid',
      clientId: 1,
      year: 2026,
      month: 11,
      netAmountCents: 100000,
      vatAmountCents: 19000,
      grossAmountCents: 119000,
      vatRateBasisPoints: 1900,
      paymentDate: '2026-12-05'
    }),
    makeInvoice({
      id: 2,
      source: 'solidtime',
      status: 'finalized',
      clientId: 1,
      year: 2026,
      month: 11,
      netAmountCents: 200000,
      vatAmountCents: 38000,
      grossAmountCents: 238000,
      vatRateBasisPoints: 1900,
      rows: [workRow('backend', 3600), workRow('frontend', 1800)]
    }),
    makeInvoice({
      id: 3,
      source: 'junico',
      status: 'paid',
      clientId: 2,
      year: 2026,
      month: 11,
      netAmountCents: 50000,
      vatAmountCents: 10000,
      grossAmountCents: 60000,
      vatRateBasisPoints: 1900,
      number: 'JU-TAXED',
      paymentDate: '2026-12-01'
    }),
    makeInvoice({
      id: 4,
      source: 'junico',
      status: 'paid',
      clientId: 2,
      year: 2026,
      month: 10,
      netAmountCents: 40000,
      vatAmountCents: 0,
      grossAmountCents: 40000,
      vatRateBasisPoints: 0,
      number: 'JU-EXEMPT'
    }),
    makeInvoice({
      id: 5,
      source: 'junico',
      status: 'paid',
      clientId: 2,
      year: 2026,
      month: 12,
      netAmountCents: 10000,
      vatAmountCents: 1900,
      grossAmountCents: 11900,
      vatRateBasisPoints: 1900,
      number: 'JU-PENDING'
    }),
    makeInvoice({
      id: 6,
      source: 'solidtime',
      status: 'draft',
      clientId: 1,
      year: 2026,
      month: 11,
      netAmountCents: 999999,
      vatAmountCents: 189999,
      grossAmountCents: 1189998,
      vatRateBasisPoints: 1900,
      number: null
    })
  ]
  const expenses = [
    makeExpense({
      id: 1,
      relatedInvoiceId: 3,
      year: 2026,
      month: 11,
      netAmountCents: 5000,
      vatAmountCents: 950,
      grossAmountCents: 5950
    }),
    makeExpense({
      id: 2,
      relatedInvoiceId: 4,
      year: 2026,
      month: 10,
      netAmountCents: 3000,
      vatAmountCents: 570,
      grossAmountCents: 3570
    }),
    makeExpense({
      id: 3,
      relatedInvoiceNumber: 'JU-MISSING',
      year: 2026,
      month: 11,
      netAmountCents: 5000,
      vatAmountCents: 950,
      grossAmountCents: 5950
    })
  ]
  const clientNames = new Map([
    [1, 'Client One'],
    [2, 'Client Two']
  ])
  return { invoices, expenses, clientNames }
}

describe('calculateDashboard', () => {
  it('calculates revenue, expenses, cash, outstanding, hours and tax', () => {
    const { invoices, expenses, clientNames } = createFixtures()
    const report = calculateDashboard(invoices, expenses, clientNames, dashboardQuerySchema.parse({}))

    expect(dashboardResponseSchema.parse(report)).toEqual(report)
    expect(report).toEqual({
      filters: { year: null, month: null, clientId: null },
      totals: {
        revenueNetCents: 400000,
        expensesGrossCents: 15470,
        cashReceivedCents: 209480,
        directCashReceivedCents: 119000,
        junicoPayoutCents: 90480,
        pendingJunicoPayoutCents: 11900,
        pendingJunicoPayoutCount: 1,
        outstandingGrossCents: 238000,
        outstandingCount: 1,
        billableSeconds: 5400,
        hoursIncomplete: true
      },
      monthly: [
        { year: 2026, month: 10, revenueNetCents: 40000, expensesGrossCents: 3570 },
        { year: 2026, month: 11, revenueNetCents: 350000, expensesGrossCents: 11900 },
        { year: 2026, month: 12, revenueNetCents: 10000, expensesGrossCents: 0 }
      ],
      revenueByClient: [
        { clientId: 1, clientName: 'Client One', revenueNetCents: 300000 },
        { clientId: 2, clientName: 'Client Two', revenueNetCents: 100000 }
      ],
      tax: {
        outputVatCents: 68900,
        deductibleInputVatCents: 950,
        nonDeductibleInputVatCents: 570,
        pendingInputVatCents: 950,
        pendingFeeCount: 1
      }
    })
  })

  it('filters cash received by payment date month', () => {
    const { invoices, expenses, clientNames } = createFixtures()
    const report = calculateDashboard(
      invoices,
      expenses,
      clientNames,
      dashboardQuerySchema.parse({ year: 2026, month: 12 })
    )

    expect(report.monthly).toEqual([
      { year: 2026, month: 12, revenueNetCents: 10000, expensesGrossCents: 0 }
    ])
    expect(report.totals).toMatchObject({
      revenueNetCents: 10000,
      expensesGrossCents: 0,
      cashReceivedCents: 173050,
      directCashReceivedCents: 119000,
      junicoPayoutCents: 54050,
      pendingJunicoPayoutCents: 11900,
      pendingJunicoPayoutCount: 1,
      outstandingGrossCents: 0,
      outstandingCount: 0,
      billableSeconds: 0,
      hoursIncomplete: true
    })
    expect(report.tax).toEqual({
      outputVatCents: 1900,
      deductibleInputVatCents: 0,
      nonDeductibleInputVatCents: 0,
      pendingInputVatCents: 0,
      pendingFeeCount: 0
    })
  })

  it('filters invoices and linked expenses by year, month and client', () => {
    const { invoices, expenses, clientNames } = createFixtures()
    const report = calculateDashboard(
      invoices,
      expenses,
      clientNames,
      dashboardQuerySchema.parse({ year: 2026, month: 11, clientId: 1 })
    )

    expect(report.filters).toEqual({ year: 2026, month: 11, clientId: 1 })
    expect(report.totals).toMatchObject({
      revenueNetCents: 300000,
      expensesGrossCents: 0,
      cashReceivedCents: 0,
      directCashReceivedCents: 0,
      junicoPayoutCents: 0,
      pendingJunicoPayoutCents: 0,
      pendingJunicoPayoutCount: 0,
      outstandingGrossCents: 238000,
      outstandingCount: 1,
      billableSeconds: 5400,
      hoursIncomplete: true
    })
    expect(report.revenueByClient).toEqual([
      { clientId: 1, clientName: 'Client One', revenueNetCents: 300000 }
    ])
    expect(report.tax.outputVatCents).toBe(57000)
  })

  it('excludes unlinked fees from a client filter', () => {
    const { invoices, expenses, clientNames } = createFixtures()
    const report = calculateDashboard(
      invoices,
      expenses,
      clientNames,
      dashboardQuerySchema.parse({ clientId: 2 })
    )

    expect(report.totals).toMatchObject({
      revenueNetCents: 100000,
      expensesGrossCents: 9520,
      cashReceivedCents: 90480,
      directCashReceivedCents: 0,
      junicoPayoutCents: 90480,
      pendingJunicoPayoutCents: 11900,
      pendingJunicoPayoutCount: 1
    })
    expect(report.revenueByClient).toEqual([
      { clientId: 2, clientName: 'Client Two', revenueNetCents: 100000 }
    ])
    expect(report.tax).toEqual({
      outputVatCents: 11900,
      deductibleInputVatCents: 950,
      nonDeductibleInputVatCents: 570,
      pendingInputVatCents: 0,
      pendingFeeCount: 0
    })
  })

  it('counts unreferenced expenses as deductible input vat', () => {
    const { invoices, expenses, clientNames } = createFixtures()
    const unreferenced = makeExpense({
      id: 4,
      year: 2026,
      month: 11,
      netAmountCents: 2000,
      vatAmountCents: 380,
      grossAmountCents: 2380
    })
    const report = calculateDashboard(
      invoices,
      [...expenses, unreferenced],
      clientNames,
      dashboardQuerySchema.parse({})
    )

    expect(report.tax).toEqual({
      outputVatCents: 68900,
      deductibleInputVatCents: 1330,
      nonDeductibleInputVatCents: 570,
      pendingInputVatCents: 950,
      pendingFeeCount: 1
    })
  })

  it('does not mark hours incomplete when all invoices have work rows', () => {
    const invoice = makeInvoice({
      id: 1,
      source: 'solidtime',
      status: 'sent',
      clientId: 1,
      year: 2026,
      month: 11,
      netAmountCents: 100000,
      vatAmountCents: 19000,
      grossAmountCents: 119000,
      vatRateBasisPoints: 1900,
      rows: [workRow('backend', 1800)]
    })
    const report = calculateDashboard(
      [invoice],
      [],
      new Map([[1, 'Client One']]),
      dashboardQuerySchema.parse({})
    )

    expect(report.totals.billableSeconds).toBe(1800)
    expect(report.totals.hoursIncomplete).toBe(false)
  })

  it('validates dashboard query parameters', () => {
    expect(dashboardQuerySchema.parse({ year: '2026', month: '11', clientId: '2' })).toEqual({
      year: 2026,
      month: 11,
      clientId: 2
    })
    expect(dashboardQuerySchema.safeParse({ month: '11' }).success).toBe(false)
    expect(dashboardQuerySchema.safeParse({ year: '999' }).success).toBe(false)
  })
})
