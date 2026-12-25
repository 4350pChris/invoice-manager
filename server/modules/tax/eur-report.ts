import { getExpenses } from '#server/modules/expenses/queries'
import { getInvoices } from '#server/modules/invoices/queries'
import { eurReportSchema, type EurQuery } from '#shared/schemas/tax'
import { calculateEur } from './eur-calculate'

export async function getEur(query: EurQuery) {
  const [invoices, expenses] = await Promise.all([
    getInvoices(),
    getExpenses()
  ])
  return eurReportSchema.parse(calculateEur(invoices, expenses, query))
}
