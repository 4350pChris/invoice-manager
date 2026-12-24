import { db } from '@nuxthub/db'
import { and, eq, notExists } from 'drizzle-orm'
import { clients } from '#server/db/schema/clients'
import { invoices } from '#server/db/schema/invoices'
import { saveInvoiceDraft } from '#server/modules/invoices/drafts'
import { previousBillingPeriod } from '#shared/utils/billingPeriod'

export default defineTask({
  meta: {
    name: 'create-monthly-drafts',
    description: 'Create drafts for Solidtime clients for the previous month'
  },
  async run() {
    const { year, month } = previousBillingPeriod()
    const monthlyClients = await db.select({ id: clients.id, name: clients.name })
      .from(clients)
      .where(and(
        eq(clients.billingSource, 'solidtime'),
        notExists(
          db.select({ id: invoices.id }).from(invoices).where(and(
            eq(invoices.clientId, clients.id),
            eq(invoices.year, year),
            eq(invoices.month, month)
          ))
        )
      ))
    const created: { clientId: number, clientName: string, invoiceId: number }[] = []
    const failed: { clientId: number, clientName: string, error: string }[] = []

    for (const client of monthlyClients) {
      try {
        const invoice = await saveInvoiceDraft(client.id, year, month)
        created.push({ clientId: client.id, clientName: client.name, invoiceId: invoice.id })
      } catch (error) {
        failed.push({
          clientId: client.id,
          clientName: client.name,
          error: error instanceof Error ? error.message : 'Unknown error'
        })
      }
    }

    return { result: { year, month, created, failed } }
  }
})
