import type { DashboardQuery, DashboardResponse } from '../../../shared/schemas/dashboard'
import type { ExpenseRecord } from '../../../shared/schemas/expenses'
import type { InvoiceRecord } from '../../../shared/schemas/invoices'

interface MonthTotals {
  year: number
  month: number
  revenueNetCents: number
  expensesGrossCents: number
}

interface ClientRevenue {
  clientId: number
  clientName: string
  revenueNetCents: number
}

function monthKey(year: number, month: number) {
  return `${year}-${String(month).padStart(2, '0')}`
}

export function calculateDashboard(
  invoices: InvoiceRecord[],
  expenses: ExpenseRecord[],
  clientNames: ReadonlyMap<number, string>,
  query: DashboardQuery
): DashboardResponse {
  const issuedInvoices = invoices.filter(invoice => invoice.status !== 'draft')
  const invoiceById = new Map(issuedInvoices.map(invoice => [invoice.id, invoice]))

  function linkedInvoiceFor(expense: ExpenseRecord) {
    return expense.relatedInvoiceId === null
      ? undefined
      : invoiceById.get(expense.relatedInvoiceId)
  }

  const feeGrossByInvoiceId = new Map<number, number>()
  for (const expense of expenses) {
    const invoice = linkedInvoiceFor(expense)
    if (invoice) {
      feeGrossByInvoiceId.set(
        invoice.id,
        (feeGrossByInvoiceId.get(invoice.id) ?? 0) + expense.grossAmountCents
      )
    }
  }

  function matchesPeriod(year: number, month: number) {
    return (query.year === undefined || query.year === year)
      && (query.month === undefined || query.month === month)
  }

  function matchesClient(clientId: number) {
    return query.clientId === undefined || query.clientId === clientId
  }

  const filteredInvoices = issuedInvoices.filter(invoice =>
    matchesPeriod(invoice.year, invoice.month) && matchesClient(invoice.clientId)
  )
  const filteredExpenses = expenses.filter(expense =>
    matchesPeriod(expense.year, expense.month)
    && (query.clientId === undefined || linkedInvoiceFor(expense)?.clientId === query.clientId)
  )

  let revenueNetCents = 0
  let outputVatCents = 0
  let outstandingGrossCents = 0
  let outstandingCount = 0
  let billableSeconds = 0
  let hoursIncomplete = false
  const monthlyMap = new Map<string, MonthTotals>()
  const revenueByClientMap = new Map<number, ClientRevenue>()

  function monthlyTotalsFor(year: number, month: number) {
    const key = monthKey(year, month)
    const existing = monthlyMap.get(key)
    if (existing) {
      return existing
    }
    const totals = {
      year,
      month,
      revenueNetCents: 0,
      expensesGrossCents: 0
    }
    monthlyMap.set(key, totals)
    return totals
  }

  for (const invoice of filteredInvoices) {
    revenueNetCents += invoice.netAmountCents
    outputVatCents += invoice.vatAmountCents
    if (invoice.status === 'finalized' || invoice.status === 'sent') {
      outstandingGrossCents += invoice.grossAmountCents
      outstandingCount += 1
    }
    if (invoice.rows.length === 0) {
      hoursIncomplete = true
    } else {
      for (const row of invoice.rows) {
        billableSeconds += row.durationSeconds
      }
    }

    monthlyTotalsFor(invoice.year, invoice.month).revenueNetCents += invoice.netAmountCents

    const clientRevenue = revenueByClientMap.get(invoice.clientId) ?? {
      clientId: invoice.clientId,
      clientName: clientNames.get(invoice.clientId) ?? invoice.client.name,
      revenueNetCents: 0
    }
    clientRevenue.revenueNetCents += invoice.netAmountCents
    revenueByClientMap.set(invoice.clientId, clientRevenue)
  }

  let expensesGrossCents = 0
  let deductibleInputVatCents = 0
  let nonDeductibleInputVatCents = 0
  let pendingInputVatCents = 0
  let pendingFeeCount = 0

  for (const expense of filteredExpenses) {
    expensesGrossCents += expense.grossAmountCents

    monthlyTotalsFor(expense.year, expense.month).expensesGrossCents += expense.grossAmountCents

    const invoice = linkedInvoiceFor(expense)
    if (!invoice && expense.relatedInvoiceNumber) {
      // A fee still awaits the referenced income invoice. Purchases without a
      // reference (manually added) count as deductible — their input tax is
      // not tied to a specific sale.
      pendingInputVatCents += expense.vatAmountCents
      pendingFeeCount += 1
    } else if (!invoice || invoice.vatRateBasisPoints > 0) {
      deductibleInputVatCents += expense.vatAmountCents
    } else {
      nonDeductibleInputVatCents += expense.vatAmountCents
    }
  }

  let directCashReceivedCents = 0
  let junicoPayoutCents = 0
  let pendingJunicoPayoutCents = 0
  let pendingJunicoPayoutCount = 0

  for (const invoice of issuedInvoices) {
    if (invoice.status !== 'paid' || !matchesClient(invoice.clientId)) {
      continue
    }
    const paymentYear = invoice.paymentDate
      ? Number(invoice.paymentDate.slice(0, 4))
      : invoice.year
    const paymentMonth = invoice.paymentDate
      ? Number(invoice.paymentDate.slice(5, 7))
      : invoice.month
    if (!matchesPeriod(paymentYear, paymentMonth)) {
      continue
    }

    if (invoice.source === 'junico') {
      const feeGrossCents = feeGrossByInvoiceId.get(invoice.id)
      if (feeGrossCents === undefined) {
        pendingJunicoPayoutCents += invoice.grossAmountCents
        pendingJunicoPayoutCount += 1
      } else {
        junicoPayoutCents += invoice.grossAmountCents - feeGrossCents
      }
    } else {
      directCashReceivedCents += invoice.grossAmountCents
    }
  }

  const monthly = [...monthlyMap.values()].sort((a, b) =>
    a.year - b.year || a.month - b.month
  )
  const revenueByClient = [...revenueByClientMap.values()].sort((a, b) =>
    b.revenueNetCents - a.revenueNetCents || a.clientName.localeCompare(b.clientName)
  )

  return {
    filters: {
      year: query.year ?? null,
      month: query.month ?? null,
      clientId: query.clientId ?? null
    },
    totals: {
      revenueNetCents,
      expensesGrossCents,
      cashReceivedCents: directCashReceivedCents + junicoPayoutCents,
      directCashReceivedCents,
      junicoPayoutCents,
      pendingJunicoPayoutCents,
      pendingJunicoPayoutCount,
      outstandingGrossCents,
      outstandingCount,
      billableSeconds,
      hoursIncomplete
    },
    monthly,
    revenueByClient,
    tax: {
      outputVatCents,
      deductibleInputVatCents,
      nonDeductibleInputVatCents,
      pendingInputVatCents,
      pendingFeeCount
    }
  }
}
