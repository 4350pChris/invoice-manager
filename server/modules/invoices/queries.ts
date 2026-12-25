import { db } from '@nuxthub/db'
import { invoiceRecordSchema } from '#shared/schemas/invoices'
import type { invoices } from '#server/db/schema/invoices'

const withRows = { rows: { with: { timeEntries: true } } } as const

function parseInvoice(row: typeof invoices.$inferSelect & { rows: unknown[] }) {
  return invoiceRecordSchema.parse(row)
}

export async function getInvoices() {
  const rows = await db.query.invoices.findMany({
    with: withRows,
    // ponytail: newest period first, matching the table's default sort
    orderBy: (invoices, { desc }) => [desc(invoices.year), desc(invoices.month), desc(invoices.id)]
  })
  return rows.map(parseInvoice)
}

export async function getInvoice(id: number, database: Pick<typeof db, 'query'> = db) {
  const row = await database.query.invoices.findFirst({
    where: (invoices, { eq }) => eq(invoices.id, id),
    with: withRows
  })

  return row ? parseInvoice(row) : null
}
