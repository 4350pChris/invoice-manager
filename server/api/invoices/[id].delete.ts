import { deleteInvoice } from '#server/modules/invoices/delete'
import { idParamsSchema } from '#server/utils/router-params'

export default defineEventHandler(async (event) => {
  const { id } = await getValidatedRouterParams(event, idParamsSchema.parse)

  if (!await deleteInvoice(id)) {
    throw createError({ statusCode: 404, message: 'Invoice not found' })
  }

  setResponseStatus(event, 204)
})
