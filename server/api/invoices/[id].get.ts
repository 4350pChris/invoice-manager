import { getInvoice } from '#server/modules/invoices/queries'

export default defineEventHandler(async (event) => {
  const id = getRouterParam(event, 'id')
  if (!id) {
    throw createError({ statusCode: 400, message: 'Missing invoice ID' })
  }

  const invoice = await getInvoice(id)
  if (!invoice) {
    throw createError({ statusCode: 404, message: 'Invoice not found' })
  }

  return invoice
})
