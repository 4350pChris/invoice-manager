import { describe, expect, it } from 'vitest'
import { clientRecordSchema, clientSchema } from '../../shared/schemas/clients'

const details = {
  name: 'Example Client',
  address: { street: 'Example Street 1', postalCode: '12345', city: 'Berlin', country: 'Germany' }
}

const billing = {
  invoiceRecipientEmail: 'client@example.com',
  hourlyRateCents: 4000,
  vatRateBasisPoints: 1900
}

describe('client billing source', () => {
  it('requires a valid Solidtime mapping and billing details', () => {
    const client = { ...details, ...billing, billingSource: 'solidtime' }
    expect(clientSchema.safeParse(client).success).toBe(false)
    expect(clientSchema.safeParse({ ...client, solidtimeClientId: 'invalid' }).success).toBe(false)
    expect(clientSchema.safeParse({ ...client, solidtimeClientId: 'b6f1384d-6dc2-4f93-872d-2f53df481d30' }).success).toBe(true)
  })

  it('accepts a PDF client without Solidtime billing fields', () => {
    expect(clientSchema.parse({ ...details, billingSource: 'pdf' })).toEqual({ ...details, billingSource: 'pdf' })
  })

  it('requires an explicit billing source for saved client documents', () => {
    const document = { ...details, ...billing, id: 'b6f1384d-6dc2-4f93-872d-2f53df481d30' }
    expect(clientRecordSchema.safeParse(document).success).toBe(false)
    expect(clientSchema.safeParse(details).success).toBe(false)
  })
})
