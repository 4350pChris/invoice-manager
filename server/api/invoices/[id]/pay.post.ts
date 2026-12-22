import { db } from '@nuxthub/db'
import { and, eq } from 'drizzle-orm'
import { idParamsSchema } from '#server/utils/router-params'
import { invoicePaymentSchema } from '#shared/schemas/invoices'
import { invoices } from '#server/db/schema/invoices'
import { getInvoice } from '#server/modules/invoices/queries'

export default defineEventHandler(async (event) => {
  const { id } = await getValidatedRouterParams(event, idParamsSchema.parse)
  const { paymentDate } = await readValidatedBody(event, invoicePaymentSchema.parse)

  const updated = await db.update(invoices).set({ status: 'paid', paymentDate })
    .where(and(eq(invoices.id, id), eq(invoices.status, 'sent')))
    .returning({ id: invoices.id }).get()

  const invoice = await getInvoice(id)
  if (!invoice) {
    throw createError({ statusCode: 404, message: 'Invoice not found' })
  }
  if (!updated) {
    throw createError({ statusCode: 409, message: 'Only sent invoices can be marked as paid' })
  }

  return invoice
})
