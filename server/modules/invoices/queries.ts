import { db } from '@nuxthub/db'
import { invoiceRecordSchema } from '#shared/schemas/invoices'
import type { invoices } from '#server/db/schema/invoices'

const withRows = { rows: { with: { timeEntries: true } } } as const

function parseInvoice(row: typeof invoices.$inferSelect & { rows: unknown[] }) {
  return invoiceRecordSchema.parse({ ...row, billingPeriod: { year: row.year, month: row.month } })
}

export async function getInvoices() {
  const rows = await db.query.invoices.findMany({ with: withRows })
  return rows.map(parseInvoice)
}

export async function getInvoice(id: string, database: Pick<typeof db, 'query'> = db) {
  const row = await database.query.invoices.findFirst({
    where: (invoices, { eq }) => eq(invoices.id, id),
    with: withRows
  })

  return row ? parseInvoice(row) : null
}
