import { invoiceDocumentSchema, invoiceSchema } from '#shared/schemas/invoices'
import { defineModel } from '#server/database/model'

export const invoices = defineModel({ collection: 'invoices', schema: invoiceSchema, documentSchema: invoiceDocumentSchema })
