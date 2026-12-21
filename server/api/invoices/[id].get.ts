import { invoices } from '#server/modules/invoices/models'

export default defineEventHandler(async (event) => {
  const id = getRouterParam(event, 'id')
  if (!id) {
    throw createError({ statusCode: 400, message: 'Missing invoice ID' })
  }

  const invoice = await invoices.findById(id)
  if (!invoice) {
    throw createError({ statusCode: 404, message: 'Invoice not found' })
  }

  return invoice
})
