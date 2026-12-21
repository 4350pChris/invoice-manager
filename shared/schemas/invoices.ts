import { z } from 'zod'
import { businessSchema } from './business'
import { solidtimeBilledClientSchema } from './clients'

const amountCents = z.int().nonnegative()
const durationSeconds = z.int().nonnegative()

const billingPeriodSchema = z.object({
  year: z.int().min(1000).max(9998),
  month: z.int().min(1).max(12)
})

export const invoiceSelectionSchema = billingPeriodSchema.extend({
  clientId: z.int().positive()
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
  projectId: z.uuid(),
  projectName: z.string().nonempty(),
  durationSeconds,
  durationMinutes: z.int().nonnegative(),
  description: z.string(),
  netAmountCents: amountCents,
  timeEntries: z.array(timeEntrySchema)
})

const clientSnapshotSchema = solidtimeBilledClientSchema.pick({
  name: true,
  address: true,
  solidtimeClientId: true,
  invoiceRecipientEmail: true
})

const invoiceDetailsSchema = z.object({
  source: z.literal('solidtime'),
  clientId: invoiceSelectionSchema.shape.clientId,
  business: businessSchema,
  client: clientSnapshotSchema,
  currency: z.literal('EUR'),
  hourlyRateCents: solidtimeBilledClientSchema.shape.hourlyRateCents,
  vatRateBasisPoints: solidtimeBilledClientSchema.shape.vatRateBasisPoints,
  netAmountCents: amountCents,
  vatAmountCents: amountCents,
  grossAmountCents: amountCents,
  billingPeriod: billingPeriodSchema,
  rows: z.array(projectRowSchema)
})

export const invoiceStatuses = ['draft', 'finalized', 'sent', 'paid', 'cancelled'] as const

const draftInvoiceSchema = invoiceDetailsSchema.extend({
  status: z.literal('draft')
})

const issuedInvoiceSchema = invoiceDetailsSchema.extend({
  number: z.string().regex(/^[1-9]\d*\/\d{4}$/),
  issueDate: z.iso.date(),
  paymentDueDate: z.iso.date(),
  status: z.enum(['finalized', 'sent', 'cancelled'])
})

export const invoiceSchema = z.discriminatedUnion('status', [
  draftInvoiceSchema,
  issuedInvoiceSchema,
  issuedInvoiceSchema.extend({ status: z.literal('paid'), paymentDate: z.iso.date() })
])

export const invoiceRecordSchema = invoiceSchema.and(z.object({ id: z.int().positive() }))

export type InvoiceSelection = z.infer<typeof invoiceSelectionSchema>
export type ProjectRow = z.infer<typeof projectRowSchema>
export type Invoice = z.infer<typeof invoiceSchema>
export type InvoiceRecord = z.infer<typeof invoiceRecordSchema>
