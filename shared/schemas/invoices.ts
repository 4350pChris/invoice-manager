import { z } from 'zod'
import { businessSchema } from './business'
import { solidtimeBilledClientSchema } from './clients'

const amountCents = z.int().nonnegative()
const durationSeconds = z.int().nonnegative()

export const invoiceSelectionSchema = z.object({
  clientId: z.uuid(),
  year: z.int().min(1000).max(9998),
  month: z.int().min(1).max(12)
})

const reportTimeEntrySchema = z.object({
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
  timeEntries: z.array(reportTimeEntrySchema),
  description: z.string(),
  netAmountCents: amountCents
})

const invoiceDetailsSchema = z.object({
  source: z.literal('solidtime'),
  clientId: z.uuid(),
  business: businessSchema,
  client: solidtimeBilledClientSchema.pick({
    name: true,
    address: true,
    solidtimeClientId: true,
    invoiceRecipientEmail: true
  }),
  billingPeriod: z.object({
    year: z.int().min(1000).max(9998),
    month: z.int().min(1).max(12)
  }),
  rows: z.array(projectRowSchema),
  currency: z.literal('EUR'),
  hourlyRateCents: solidtimeBilledClientSchema.shape.hourlyRateCents,
  vatRateBasisPoints: solidtimeBilledClientSchema.shape.vatRateBasisPoints,
  netAmountCents: amountCents,
  vatAmountCents: amountCents,
  grossAmountCents: amountCents
})

const draftInvoiceSchema = invoiceDetailsSchema.extend({
  status: z.literal('draft')
})

const issuedInvoiceSchema = invoiceDetailsSchema.extend({
  status: z.enum(['finalized', 'sent', 'cancelled']),
  number: z.string().regex(/^[1-9]\d*\/\d{4}$/),
  issueDate: z.iso.date(),
  paymentDueDate: z.iso.date()
})

export const invoiceSchema = z.discriminatedUnion('status', [
  draftInvoiceSchema,
  issuedInvoiceSchema,
  issuedInvoiceSchema.extend({ status: z.literal('paid'), paymentDate: z.iso.date() })
])

export const invoiceDocumentSchema = invoiceSchema.and(z.object({ _id: z.string() }))

export type ProjectRow = z.infer<typeof projectRowSchema>
export type Invoice = z.infer<typeof invoiceSchema>
export type InvoiceDocument = z.infer<typeof invoiceDocumentSchema>
