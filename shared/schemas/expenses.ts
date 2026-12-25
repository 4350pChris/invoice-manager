import { z } from 'zod'
import {
  amountCentsSchema,
  billingMonthSchema,
  billingYearSchema,
  feePercentSchema
} from './domain'

// Values map to Anlage EÜR expense lines (see specs/tax-reports.md).
export const expenseCategories = [
  'platform_fee',
  'software',
  'telecom',
  'travel',
  'office',
  'equipment',
  'other'
] as const

export const expenseCategorySchema = z.enum(expenseCategories)

export const expenseRecordSchema = z.object({
  id: z.number(),
  documentId: z.number().nullable(),
  invoiceNumber: z.string(),
  relatedInvoiceId: z.number().nullable(),
  relatedInvoiceNumber: z.string().nullable(),
  issueDate: z.iso.date(),
  year: billingYearSchema,
  month: billingMonthSchema,
  category: expenseCategorySchema.default('platform_fee'),
  feeBaseCents: amountCentsSchema,
  feePercent: feePercentSchema,
  netAmountCents: amountCentsSchema,
  vatAmountCents: amountCentsSchema,
  grossAmountCents: amountCentsSchema
})

export type ExpenseRecord = z.infer<typeof expenseRecordSchema>
export type ExpenseCategory = z.infer<typeof expenseCategorySchema>

export const expenseCategoryUpdateSchema = z.object({
  category: expenseCategorySchema
})

export const createExpenseSchema = z.object({
  // Supplier invoice number; the module generates an internal one when absent.
  invoiceNumber: z.string().trim().nonempty().optional(),
  issueDate: z.iso.date(),
  category: expenseCategorySchema,
  netAmountCents: amountCentsSchema,
  vatAmountCents: amountCentsSchema
})

export type CreateExpense = z.infer<typeof createExpenseSchema>
