import { idParamsSchema } from '#server/utils/router-params'
import { getInvoice } from '#server/modules/invoices/queries'
import { renderInvoicePdf } from '#server/templates/invoice-pdf'

export default defineEventHandler(async (event) => {
  const { id } = await getValidatedRouterParams(event, idParamsSchema.parse)
  const invoice = await getInvoice(id)

  if (!invoice) {
    throw createError({ statusCode: 404, message: 'Invoice not found' })
  }
  if (invoice.source !== 'solidtime' || invoice.status === 'draft') {
    throw createError({ statusCode: 409, message: 'Only finalized Solidtime invoices can be printed' })
  }

  const { pdfRenderOrigin } = useRuntimeConfig(event)
  const url = new URL(`/invoices/print/${id}`, pdfRenderOrigin)
  const pdf = await renderInvoicePdf(url.href)
  setHeader(event, 'Content-Type', 'application/pdf')
  setHeader(event, 'Content-Disposition', `inline; filename="Rechnung_${invoice.number.replace('/', '-')}.pdf"`)
  return pdf
})
