import { getExpenses } from '#server/modules/expenses/queries'
import { getInvoices } from '#server/modules/invoices/queries'
import { ustvaReportSchema, type UstvaQuery } from '#shared/schemas/tax'
import { calculateUstva } from './ustva-calculate'

export async function getUstva(query: UstvaQuery) {
  const [invoices, expenses] = await Promise.all([
    getInvoices(),
    getExpenses()
  ])
  return ustvaReportSchema.parse(calculateUstva(invoices, expenses, query))
}
