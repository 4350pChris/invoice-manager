import { idParamsSchema } from '#server/utils/router-params'
import { finalizeInvoice } from '#server/modules/invoices/finalization'

export default defineEventHandler(async (event) => {
  const { id } = await getValidatedRouterParams(event, idParamsSchema.parse)
  return finalizeInvoice(id)
})
