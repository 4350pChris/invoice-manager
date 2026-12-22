import { idParamsSchema } from '#server/utils/router-params'
import { sendInvoice } from '#server/modules/invoices/email'

export default defineEventHandler(async (event) => {
  const { id } = await getValidatedRouterParams(event, idParamsSchema.parse)
  return sendInvoice(id)
})
