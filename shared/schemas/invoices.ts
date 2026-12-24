import { z } from 'zod'
import { businessSchema } from './business'
import { solidtimeBilledClientSchema } from './clients'
import {
  amountCentsSchema,
  billingMonthSchema,
  billingYearSchema,
  clientIdSchema,
  vatRateBasisPointsSchema
} from './domain'

const durationSeconds = z.int().nonnegative()

export const directInvoiceNumberSchema = z.string().trim().regex(/^[1-9]\d*\/\d{4}$/)

export const invoiceNumberingSchema = z.object({
  year: z.coerce.number().int().min(1000).max(9999),
  nextSequence: z.int().positive()
})

export const invoiceSelectionSchema = z.object({
  year: billingYearSchema,
  month: billingMonthSchema,
  clientId: clientIdSchema
})

const timeEntrySchema = z.object({
  id: z.uuid(),
  start: z.iso.datetime(),
  end: z.iso.datetime(),
  durationSeconds,
  taskId: z.uuid().nullable(),
  taskName: z.string().nullable(),
  description: z.string().nullable()
})

export const projectRowSchema = z.object({
  // Tracked-time rows carry the solidtime project id; imported rows simply
  // carry the project name — the column is plain text either way.
  projectId: z.string().nonempty(),
  projectName: z.string().nonempty(),
  durationSeconds,
  durationMinutes: z.int().nonnegative(),
  netAmountCents: amountCentsSchema,
  timeEntries: z.array(timeEntrySchema)
})

const clientSnapshotSchema = solidtimeBilledClientSchema.pick({
  name: true,
  address: true,
  solidtimeClientId: true,
  invoiceRecipientEmail: true
})

export const invoiceSources = ['solidtime', 'direct', 'junico'] as const

const invoiceDetailsSchema = z.object({
  source: z.enum(invoiceSources),
  clientId: invoiceSelectionSchema.shape.clientId,
  business: businessSchema.partial().required({ name: true, address: true }),
  client: clientSnapshotSchema.partial({ solidtimeClientId: true, invoiceRecipientEmail: true }),
  currency: z.literal('EUR'),
  hourlyRateCents: solidtimeBilledClientSchema.shape.hourlyRateCents.nullable(),
  vatRateBasisPoints: vatRateBasisPointsSchema,
  netAmountCents: amountCentsSchema,
  vatAmountCents: amountCentsSchema,
  grossAmountCents: amountCentsSchema,
  year: billingYearSchema,
  month: billingMonthSchema,
  rows: z.array(projectRowSchema)
})

export const invoiceStatuses = ['draft', 'finalized', 'sent', 'paid'] as const

const draftInvoiceSchema = invoiceDetailsSchema.extend({
  source: z.literal('solidtime'),
  business: businessSchema,
  client: clientSnapshotSchema,
  hourlyRateCents: solidtimeBilledClientSchema.shape.hourlyRateCents,
  status: z.literal('draft')
})

const issuedInvoiceSchema = invoiceDetailsSchema.extend({
  number: z.string().nonempty(),
  issueDate: z.iso.date(),
  paymentDueDate: z.iso.date().nullable(),
  taxTreatmentText: z.string().nullable(),
  status: z.enum(['finalized', 'sent'])
})

export const invoiceSchema = z.discriminatedUnion('status', [
  draftInvoiceSchema,
  issuedInvoiceSchema,
  issuedInvoiceSchema.extend({ status: z.literal('paid'), paymentDate: z.iso.date().nullable() })
]).refine(invoice => invoice.status === 'draft' || invoice.source !== 'solidtime' || (
  directInvoiceNumberSchema.safeParse(invoice.number).success && invoice.paymentDueDate !== null
), 'Generated invoices require a direct invoice number and payment due date')

export const invoicePaymentSchema = z.object({
  paymentDate: z.iso.date()
})

export const invoiceEmailSchema = z.object({
  recipient: z.email(),
  bcc: z.email().optional(),
  subject: z.string().trim().min(1),
  body: z.string().trim().min(1)
})

export type InvoiceEmail = z.infer<typeof invoiceEmailSchema>

export const invoiceRecordSchema = invoiceSchema.and(z.object({
  id: z.int().positive(),
  documentId: z.int().positive().nullable()
}))

export type InvoiceStatus = typeof invoiceStatuses[number]
export type InvoiceSelection = z.infer<typeof invoiceSelectionSchema>
export type ProjectRow = z.infer<typeof projectRowSchema>
export type Invoice = z.infer<typeof invoiceSchema>
export type InvoiceRecord = z.infer<typeof invoiceRecordSchema>
