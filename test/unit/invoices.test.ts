import { describe, expect, it } from 'vitest'
import { invoiceSchema } from '../../shared/schemas/invoices'

const address = { street: 'Example Street 1', postalCode: '12345', city: 'Berlin', country: 'Germany' }
const importedInvoice = {
  clientId: 1,
  business: { name: 'Example Business', address },
  client: { name: 'Example Client', address },
  currency: 'EUR',
  hourlyRateCents: null,
  vatRateBasisPoints: 0,
  netAmountCents: 56000,
  vatAmountCents: 0,
  grossAmountCents: 56000,
  billingPeriod: { year: 2026, month: 11 },
  rows: [],
  status: 'sent',
  issueDate: '2026-12-01',
  paymentDueDate: null,
  taxTreatmentText: null
}

describe('invoice sources', () => {
  it.each([
    { source: 'direct', number: '1/2026' },
    { source: 'junico', number: 'JU-2600000002' }
  ])('accepts $source invoices without work data', (details) => {
    expect(invoiceSchema.safeParse({ ...importedInvoice, ...details }).success).toBe(true)
  })

  it('only accepts drafts from Solidtime', () => {
    expect(invoiceSchema.safeParse({ ...importedInvoice, source: 'junico', status: 'draft' }).success).toBe(false)
  })
})
