import { idParamsSchema } from '#server/utils/router-params'
import { finalizeInvoice, createInvoiceDocument } from '#server/modules/invoices/finalization'
import { renderInvoicePdf } from '~~/server/templates/invoice-pdf'

export default defineEventHandler(async (event) => {
  const { id } = await getValidatedRouterParams(event, idParamsSchema.parse)

  const { pdfRenderOrigin } = useRuntimeConfig(event)
  const url = new URL(`/invoices/print/${id}`, pdfRenderOrigin)

  const invoice = await finalizeInvoice(id)

  if (invoice.documentId !== null) {
    return invoice
  }

  const pdf = await renderInvoicePdf(url.href)
  return await createInvoiceDocument(id, pdf)
})
