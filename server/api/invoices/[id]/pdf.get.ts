import { db } from '@nuxthub/db'
import { eq } from 'drizzle-orm'
import { idParamsSchema } from '#server/utils/router-params'
import { invoices } from '#server/db/schema/invoices'
import { documents } from '#server/db/schema/documents'
import { sendPdf } from '#server/utils/pdf'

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

  return sendPdf(event, document)
})
