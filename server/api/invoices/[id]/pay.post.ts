import { idParamsSchema } from '#server/utils/router-params'
import { invoicePaymentSchema } from '#shared/schemas/invoices'
import { payInvoice } from '#server/modules/invoices/payment'

export default defineEventHandler(async (event) => {
  const { id } = await getValidatedRouterParams(event, idParamsSchema.parse)
  const { paymentDate } = await readValidatedBody(event, invoicePaymentSchema.parse)
  return await payInvoice(id, paymentDate)
})
