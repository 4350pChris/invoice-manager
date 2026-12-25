import { z } from 'zod'
import { expenseCategorySchema } from './expenses'
import { directInvoiceNumberSchema } from './invoices'
import {
  amountCentsSchema,
  billingMonthSchema,
  billingYearSchema,
  clientIdSchema,
  feePercentSchema,
  paymentPeriodDaysSchema,
  vatRateBasisPointsSchema
} from './domain'

export const importKinds = ['direct', 'junico-income', 'junico-fee'] as const

export type ImportKind = typeof importKinds[number]

const extractedLineItemSchema = z.object({
  description: z.string(),
  hours: z.number().nullable(),
  rateCents: amountCentsSchema,
  amountCents: amountCentsSchema
})

export type ExtractedLineItem = z.infer<typeof extractedLineItemSchema>

// Direct invoices come from the app's own table layout, which also names
// the project per row; junico invoices have no project column.
const extractedDirectLineItemSchema = extractedLineItemSchema.extend({ project: z.string() })

export type ExtractedDirectLineItem = z.infer<typeof extractedDirectLineItemSchema>

const invoiceNumberSchema = z.string().trim().min(1)

const extractedDirectSchema = z.object({
  kind: z.literal('direct'),
  invoiceNumber: directInvoiceNumberSchema,
  issueDate: z.iso.date(),
  year: billingYearSchema,
  month: billingMonthSchema,
  clientName: z.string(),
  clientAddress: z.string(),
  vatRateBasisPoints: vatRateBasisPointsSchema.nullable(),
  netAmountCents: amountCentsSchema,
  vatAmountCents: amountCentsSchema,
  grossAmountCents: amountCentsSchema,
  paymentPeriodDays: paymentPeriodDaysSchema.nullable(),
  lineItems: z.array(extractedDirectLineItemSchema)
})

const extractedJunicoIncomeSchema = z.object({
  kind: z.literal('junico-income'),
  invoiceNumber: invoiceNumberSchema,
  issueDate: z.iso.date(),
  year: billingYearSchema,
  month: billingMonthSchema,
  clientName: z.string(),
  clientAddress: z.string(),
  clientVatId: z.string().nullable(),
  vatRateBasisPoints: vatRateBasisPointsSchema.nullable(),
  netAmountCents: amountCentsSchema,
  vatAmountCents: amountCentsSchema,
  grossAmountCents: amountCentsSchema,
  taxTreatmentText: z.string().nullable(),
  paymentPeriodDays: paymentPeriodDaysSchema.nullable(),
  paymentDueDate: z.iso.date().nullable(),
  lineItem: extractedLineItemSchema.nullable()
})

const extractedJunicoFeeSchema = z.object({
  kind: z.literal('junico-fee'),
  invoiceNumber: invoiceNumberSchema,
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

export const extractedDocumentSchema = z.discriminatedUnion('kind', [
  extractedDirectSchema,
  extractedJunicoIncomeSchema,
  extractedJunicoFeeSchema
])

export type ExtractedDocument = z.infer<typeof extractedDocumentSchema>

export const approvalPayloadSchema = z.discriminatedUnion('kind', [
  extractedDirectSchema.extend({ clientId: clientIdSchema }),
  extractedJunicoIncomeSchema.extend({ clientId: clientIdSchema }),
  extractedJunicoFeeSchema
])

export type ApprovalPayload = z.infer<typeof approvalPayloadSchema>
