import { z } from 'zod'
import { billingMonthSchema, billingYearSchema } from './invoices'

export const importKinds = ['direct', 'junico-income', 'junico-fee'] as const

export type ImportKind = typeof importKinds[number]

const extractedLineItemSchema = z.object({
  description: z.string(),
  hours: z.number().nullable(),
  rateCents: z.number().int(),
  amountCents: z.number().int()
})

export type ExtractedLineItem = z.infer<typeof extractedLineItemSchema>

const extractedDirectSchema = z.object({
  kind: z.literal('direct'),
  invoiceNumber: z.string(),
  issueDate: z.iso.date(),
  year: billingYearSchema,
  month: billingMonthSchema,
  clientName: z.string(),
  clientAddress: z.string(),
  vatRateBasisPoints: z.number().int().nullable(),
  netAmountCents: z.number().int(),
  vatAmountCents: z.number().int(),
  grossAmountCents: z.number().int(),
  paymentPeriodDays: z.number().int().nullable()
})

const extractedJunicoIncomeSchema = z.object({
  kind: z.literal('junico-income'),
  invoiceNumber: z.string(),
  issueDate: z.iso.date(),
  year: billingYearSchema,
  month: billingMonthSchema,
  clientName: z.string(),
  clientAddress: z.string(),
  clientVatId: z.string().nullable(),
  vatRateBasisPoints: z.number().int().nullable(),
  netAmountCents: z.number().int(),
  vatAmountCents: z.number().int(),
  grossAmountCents: z.number().int(),
  taxTreatmentText: z.string().nullable(),
  paymentPeriodDays: z.number().int().nullable(),
  paymentDueDate: z.iso.date().nullable(),
  lineItem: extractedLineItemSchema.nullable()
})

const extractedJunicoFeeSchema = z.object({
  kind: z.literal('junico-fee'),
  invoiceNumber: z.string(),
  relatedInvoiceNumber: z.string().nullable(),
  issueDate: z.iso.date(),
  year: billingYearSchema,
  month: billingMonthSchema,
  feeBaseCents: z.number().int(),
  feePercent: z.number(),
  netAmountCents: z.number().int(),
  vatAmountCents: z.number().int(),
  grossAmountCents: z.number().int()
})

export const extractedDocumentSchema = z.discriminatedUnion('kind', [
  extractedDirectSchema,
  extractedJunicoIncomeSchema,
  extractedJunicoFeeSchema
])

export type ExtractedDocument = z.infer<typeof extractedDocumentSchema>

export const approvalPayloadSchema = z.discriminatedUnion('kind', [
  extractedDirectSchema.extend({ clientId: z.number().int() }),
  extractedJunicoIncomeSchema.extend({ clientId: z.number().int() }),
  extractedJunicoFeeSchema
])

export type ApprovalPayload = z.infer<typeof approvalPayloadSchema>
