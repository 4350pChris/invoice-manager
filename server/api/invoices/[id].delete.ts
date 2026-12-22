import { db } from '@nuxthub/db'
import { and, eq } from 'drizzle-orm'
import { invoices } from '#server/db/schema/invoices'
import { idParamsSchema } from '#server/utils/router-params'

export default defineEventHandler(async (event) => {
  const { id } = await getValidatedRouterParams(event, idParamsSchema.parse)

  const deleted = await db.delete(invoices)
    .where(and(eq(invoices.id, id), eq(invoices.status, 'draft')))
    .returning({ id: invoices.id }).get()

  if (!deleted) {
    const invoice = await db.select({ id: invoices.id }).from(invoices).where(eq(invoices.id, id)).get()
    if (!invoice) {
      throw createError({ statusCode: 404, message: 'Invoice not found' })
    }
    throw createError({ statusCode: 409, message: 'Only drafts can be deleted' })
  }

  setResponseStatus(event, 204)
})
