import { idParamsSchema } from '#server/utils/router-params'
import { getInvoice } from '#server/modules/invoices/queries'

export default defineEventHandler(async (event) => {
  const { id } = await getValidatedRouterParams(event, idParamsSchema.parse)

  const invoice = await getInvoice(id)
  if (!invoice) {
    throw createError({ statusCode: 404, message: 'Invoice not found' })
  }

  return invoice
})
