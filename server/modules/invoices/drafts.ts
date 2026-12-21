import { db } from '@nuxthub/db'
import { eq } from 'drizzle-orm'
import { business } from '#server/db/schema/business'
import { clients } from '#server/db/schema/clients'
import { clientSchema } from '#shared/schemas/clients'
import { invoiceDocumentSchema, type InvoiceDocument } from '#shared/schemas/invoices'
import { getDatabase } from '#server/database/client'
import { getSolidtimeProjects, getSolidtimeTasks, getSolidtimeTimeEntries } from '#server/integrations/solidtime/client'
import { calculateInvoice } from './calculations'
import { invoices } from './models'
import { groupProjectRows } from './project-rows'

export async function createInvoiceDraft(clientId: string, year: number, month: number) {
  const businessDetails = await db.select().from(business).get()

  if (!businessDetails) {
    throw createError({ statusCode: 400, message: 'Business settings are missing' })
  }

  const clientRow = await db.select().from(clients).where(eq(clients.id, clientId)).get()

  if (!clientRow) {
    throw createError({ statusCode: 404, message: 'Client not found' })
  }

  const client = clientSchema.parse(clientRow)
  if (client.billingSource !== 'solidtime') {
    throw createError({ statusCode: 400, message: 'Client does not use Solidtime billing' })
  }

  const [entries, projects, tasks] = await Promise.all([
    getSolidtimeTimeEntries(client.solidtimeClientId, year, month),
    getSolidtimeProjects(),
    getSolidtimeTasks()
  ])

  const rows = groupProjectRows(entries, projects, tasks)
  const amounts = calculateInvoice(rows, client.hourlyRateCents, client.vatRateBasisPoints)

  return invoices.create({
    source: 'solidtime',
    status: 'draft',
    clientId,
    business: businessDetails,
    client,
    billingPeriod: { year, month },
    currency: 'EUR',
    ...amounts
  })
}

export async function updateDraftDescription(id: string, projectId: string, description: string) {
  const database = await getDatabase()
  const collection = database.collection<InvoiceDocument>('invoices')
  const updated = await collection.findOneAndUpdate(
    { '_id': id, 'status': 'draft', 'rows.projectId': projectId },
    { $set: { 'rows.$.description': description } },
    { returnDocument: 'after' }
  )

  if (updated) {
    return invoiceDocumentSchema.parse(updated)
  }

  const invoice = await invoices.findById(id)
  if (!invoice) {
    throw createError({ statusCode: 404, message: 'Invoice not found' })
  }
  if (invoice.status !== 'draft') {
    throw createError({ statusCode: 409, message: 'Only drafts can be edited' })
  }

  throw createError({ statusCode: 404, message: 'Project row not found' })
}
