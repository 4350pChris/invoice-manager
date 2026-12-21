import { invoices } from '#server/modules/invoices/models'

export default defineEventHandler(() => invoices.all())
