import { getInvoices } from '#server/modules/invoices/queries'

export default defineEventHandler(() => getInvoices())
