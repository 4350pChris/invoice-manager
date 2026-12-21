import { db } from '@nuxthub/db'
import { eq } from 'drizzle-orm'
import { idParamsSchema } from '#server/utils/router-params'
import { invoices } from '#server/db/schema/invoices'
import { documents } from '#server/db/schema/documents'

export default defineEventHandler(async (event) => {
  const { id } = await getValidatedRouterParams(event, idParamsSchema.parse)

  const document = await db.select({ filename: documents.filename, data: documents.data })
    .from(invoices)
    .innerJoin(documents, eq(invoices.documentId, documents.id))
    .where(eq(invoices.id, id))
    .get()

  if (!document) {
    throw createError({ statusCode: 404, message: 'Invoice PDF not found' })
  }

  setHeader(event, 'Content-Type', 'application/pdf')
  setHeader(event, 'Content-Disposition', `inline; filename*=UTF-8''${encodeURIComponent(document.filename)}`)
  return document.data
})
