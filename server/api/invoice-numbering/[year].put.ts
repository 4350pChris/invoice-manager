import { invoiceNumberingSchema } from '#shared/schemas/invoices'
import { setNextInvoiceSequence } from '#server/modules/invoices/numbering'

export default defineEventHandler(async (event) => {
  const { year } = await getValidatedRouterParams(event, invoiceNumberingSchema.pick({ year: true }).parse)
  const { nextSequence } = await readValidatedBody(event, invoiceNumberingSchema.pick({ nextSequence: true }).parse)
  return setNextInvoiceSequence(year, nextSequence)
})
