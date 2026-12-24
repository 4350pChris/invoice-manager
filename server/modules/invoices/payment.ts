import { and, eq } from 'drizzle-orm'
import { db } from '@nuxthub/db'
import { invoices } from '#server/db/schema/invoices'
import { getInvoice } from '#server/modules/invoices/queries'

// Only sent invoices can transition to paid; the conditional update makes
// the status check atomic.
export async function payInvoice(id: number, paymentDate: string) {
  const updated = await db.update(invoices)
    .set({ status: 'paid', paymentDate })
    .where(and(
      eq(invoices.id, id),
      eq(invoices.status, 'sent')
    ))
    .returning({ id: invoices.id })
    .get()

  const invoice = await getInvoice(id)
  if (!invoice) {
    throw createError({ statusCode: 404, message: 'Invoice not found' })
  }
  if (!updated) {
    throw createError({ statusCode: 409, message: 'Only sent invoices can be marked as paid' })
  }
  return invoice
}
