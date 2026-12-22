import { invoiceSelectionSchema } from '#shared/schemas/invoices'
import { saveInvoiceDraft } from '#server/modules/invoices/drafts'

export default defineEventHandler(async (event) => {
  const { clientId, year, month } = await readValidatedBody(event, invoiceSelectionSchema.parse)
  return saveInvoiceDraft(clientId, year, month)
})
