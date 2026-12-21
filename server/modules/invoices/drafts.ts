import { invoiceDocumentSchema, type InvoiceDocument } from '#shared/schemas/invoices'
import { getDatabase } from '#server/database/client'
import { getSolidtimeProjects, getSolidtimeTasks, getSolidtimeTimeEntries } from '#server/integrations/solidtime/client'
import { businessSettings, clients } from '#server/modules/settings/models'
import { calculateInvoice } from './calculations'
import { invoices } from './models'
import { groupProjectRows } from './project-rows'

export async function createInvoiceDraft(clientId: string, year: number, month: number) {
  const business = await businessSettings.findById('business')

  if (!business) {
    throw createError({ statusCode: 400, message: 'Business settings are missing' })
  }

  const client = await clients.findById(clientId)

  if (!client) {
    throw createError({ statusCode: 404, message: 'Client not found' })
  }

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
    business,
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
