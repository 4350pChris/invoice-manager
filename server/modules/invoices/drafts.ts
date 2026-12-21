import { db } from '@nuxthub/db'
import { and, eq, exists } from 'drizzle-orm'
import { business } from '#server/db/schema/business'
import { clients } from '#server/db/schema/clients'
import { clientSchema } from '#shared/schemas/clients'
import { invoiceSchema } from '#shared/schemas/invoices'
import { invoices, invoiceRows, invoiceTimeEntries } from '#server/db/schema/invoices'
import { getSolidtimeProjects, getSolidtimeTasks, getSolidtimeTimeEntries } from '#server/integrations/solidtime/client'
import { calculateInvoice } from './calculations'
import { getInvoice } from './queries'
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

  const draft = invoiceSchema.parse({
    source: 'solidtime',
    status: 'draft',
    clientId,
    business: businessDetails,
    client,
    billingPeriod: { year, month },
    currency: 'EUR',
    ...amounts
  })

  return db.transaction(async (tx) => {
    const { rows, billingPeriod, ...details } = draft
    const { id } = await tx.insert(invoices).values({ ...details, ...billingPeriod }).returning({ id: invoices.id }).get()

    const projectRows = rows.map(({ timeEntries, ...row }) => ({ ...row, invoiceId: id }))
    const entries = rows.flatMap(row => row.timeEntries.map(entry => ({ ...entry, invoiceId: id, projectId: row.projectId })))

    if (projectRows.length) {
      await tx.insert(invoiceRows).values(projectRows)
    }
    if (entries.length) {
      await tx.insert(invoiceTimeEntries).values(entries)
    }

    const invoice = await getInvoice(id, tx)
    if (!invoice) {
      throw new Error('Created invoice could not be retrieved')
    }

    return invoice
  })
}

export async function updateDraftDescription(id: string, projectId: string, description: string) {
  const draft = db.select({ id: invoices.id }).from(invoices)
    .where(and(eq(invoices.id, id), eq(invoices.status, 'draft')))

  const updated = await db.update(invoiceRows).set({ description }).where(and(
    eq(invoiceRows.invoiceId, id),
    eq(invoiceRows.projectId, projectId),
    exists(draft)
  )).returning({ projectId: invoiceRows.projectId }).get()

  const invoice = await getInvoice(id)
  if (!invoice) {
    throw createError({ statusCode: 404, message: 'Invoice not found' })
  }
  if (updated) {
    return invoice
  }
  if (invoice.status !== 'draft') {
    throw createError({ statusCode: 409, message: 'Only drafts can be edited' })
  }

  throw createError({ statusCode: 404, message: 'Project row not found' })
}
