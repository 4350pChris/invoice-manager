import { db } from '@nuxthub/db'
import { eq } from 'drizzle-orm'
import { idParamsSchema } from '#server/utils/router-params'
import { documents } from '#server/db/schema/documents'
import { expenses } from '#server/db/schema/expenses'
import { sendPdf } from '#server/utils/pdf'

export default defineEventHandler(async (event) => {
  const { id } = await getValidatedRouterParams(event, idParamsSchema.parse)

  const document = await db.select({ filename: documents.filename, data: documents.data })
    .from(expenses)
    .innerJoin(documents, eq(expenses.documentId, documents.id))
    .where(eq(expenses.id, id))
    .get()

  if (!document) {
    throw createError({ statusCode: 404, message: 'Expense PDF not found' })
  }

  return sendPdf(event, document)
})
