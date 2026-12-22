import { invoiceNumberingSchema } from '#shared/schemas/invoices'
import { getNextInvoiceSequence } from '#server/modules/invoices/numbering'

export default defineEventHandler(async (event) => {
  const { year } = await getValidatedRouterParams(event, invoiceNumberingSchema.pick({ year: true }).parse)
  return { year, nextSequence: await getNextInvoiceSequence(year) }
})
