import { db } from '@nuxthub/db'
import { clients } from '#server/db/schema/clients'
import { dashboardResponseSchema, type DashboardQuery } from '#shared/schemas/dashboard'
import { getExpenses } from '#server/modules/expenses/queries'
import { getInvoices } from '#server/modules/invoices/queries'
import { calculateDashboard } from './calculate'

export async function getDashboard(query: DashboardQuery) {
  const [invoices, expenses, clientRows] = await Promise.all([
    getInvoices(),
    getExpenses(),
    db.select({ id: clients.id, name: clients.name }).from(clients)
  ])
  const clientNames = new Map(clientRows.map(client => [client.id, client.name]))

  return dashboardResponseSchema.parse(
    calculateDashboard(invoices, expenses, clientNames, query)
  )
}
