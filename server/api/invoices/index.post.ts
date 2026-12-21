import { invoiceSelectionSchema } from '#shared/schemas/invoices'
import { createInvoiceDraft } from '#server/modules/invoices/drafts'

export default defineEventHandler(async (event) => {
  const { clientId, year, month } = await readValidatedBody(event, invoiceSelectionSchema.parse)
  const invoice = await createInvoiceDraft(clientId, year, month)

  setResponseStatus(event, 201)
  return invoice
})
