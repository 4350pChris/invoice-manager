import { setExpenseDocument } from '#server/modules/expenses/documents'
import { idParamsSchema } from '#server/utils/router-params'

export default defineEventHandler(async (event) => {
  const { id } = await getValidatedRouterParams(event, idParamsSchema.parse)
  const parts = await readMultipartFormData(event)
  const file = parts?.find(part => part.name === 'file')
  if (!file) {
    throw createError({ statusCode: 400, message: 'Missing file' })
  }
  return setExpenseDocument(id, file.filename ?? 'receipt.pdf', file.data)
})
