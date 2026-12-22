import { db } from '@nuxthub/db'
import { and, eq } from 'drizzle-orm'
import { business } from '#server/db/schema/business'
import { clients } from '#server/db/schema/clients'
import { clientSchema } from '#shared/schemas/clients'
import { invoiceSchema } from '#shared/schemas/invoices'
import { invoices, invoiceRows, invoiceTimeEntries } from '#server/db/schema/invoices'
import { getSolidtimeProjects, getSolidtimeTasks, getSolidtimeTimeEntries } from '#server/integrations/solidtime/client'
import { calculateInvoice } from './calculations'
import { getInvoice } from './queries'
import { groupProjectRows } from './project-rows'

export async function saveInvoiceDraft(clientId: number, year: number, month: number) {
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
    const values = { ...details, ...billingPeriod }
    const existing = await tx.select({ id: invoices.id }).from(invoices).where(and(
      eq(invoices.clientId, clientId),
      eq(invoices.year, year),
      eq(invoices.month, month),
      eq(invoices.status, 'draft')
    )).get()

    const { id } = existing
      ? await tx.update(invoices).set(values).where(eq(invoices.id, existing.id)).returning({ id: invoices.id }).get()
      : await tx.insert(invoices).values(values).returning({ id: invoices.id }).get()

    if (existing) {
      await tx.delete(invoiceRows).where(eq(invoiceRows.invoiceId, id))
    }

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
      throw new Error('Draft could not be retrieved')
    }

    return invoice
  })
}
