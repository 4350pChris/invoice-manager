import { z } from 'zod'
import {
  amountCentsSchema,
  billingMonthSchema,
  billingYearSchema,
  feePercentSchema
} from './domain'

export const expenseRecordSchema = z.object({
  id: z.number(),
  documentId: z.number().nullable(),
  invoiceNumber: z.string(),
  relatedInvoiceId: z.number().nullable(),
  relatedInvoiceNumber: z.string().nullable(),
  issueDate: z.iso.date(),
  year: billingYearSchema,
  month: billingMonthSchema,
  feeBaseCents: amountCentsSchema,
  feePercent: feePercentSchema,
  netAmountCents: amountCentsSchema,
  vatAmountCents: amountCentsSchema,
  grossAmountCents: amountCentsSchema
})

export type ExpenseRecord = z.infer<typeof expenseRecordSchema>
