import { idParamsSchema } from '#server/utils/router-params'
import { sendInvoice } from '#server/modules/invoices/email'
import { invoiceEmailSchema } from '#shared/schemas/invoices'

export default defineEventHandler(async (event) => {
  const { id } = await getValidatedRouterParams(event, idParamsSchema.parse)
  const message = await readValidatedBody(event, invoiceEmailSchema.parse)
  return sendInvoice(id, message)
})
