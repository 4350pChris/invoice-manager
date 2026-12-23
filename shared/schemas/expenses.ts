import { z } from 'zod'
import { billingMonthSchema, billingYearSchema } from './invoices'

export const expenseRecordSchema = z.object({
  id: z.number(),
  documentId: z.number().nullable(),
  invoiceNumber: z.string(),
  relatedInvoiceId: z.number().nullable(),
  relatedInvoiceNumber: z.string().nullable(),
  issueDate: z.iso.date(),
  year: billingYearSchema,
  month: billingMonthSchema,
  feeBaseCents: z.number().int(),
  feePercent: z.number().int(),
  netAmountCents: z.number().int(),
  vatAmountCents: z.number().int(),
  grossAmountCents: z.number().int()
})

export type ExpenseRecord = z.infer<typeof expenseRecordSchema>
