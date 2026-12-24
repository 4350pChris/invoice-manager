import { eq } from 'drizzle-orm'
import { expect } from 'vitest'
import { db } from '@nuxthub/db'
import { business } from '../../server/db/schema/business'
import { clients } from '../../server/db/schema/clients'
import { invoices } from '../../server/db/schema/invoices'
import type { ImportFile } from '../../server/modules/imports/approval'
import type { ApprovalPayload } from '#shared/schemas/imports'
import { exampleAddressText } from './database'

export const importFile: ImportFile = {
  filename: 'import.pdf',
  data: Buffer.from('%PDF-imported test document')
}

export type DirectApproval = Extract<ApprovalPayload, { kind: 'direct' }>

export function directPayload(invoiceNumber: string, clientId: number): DirectApproval {
  return {
    kind: 'direct',
    lineItems: [{
      project: 'Backend',
      description: 'Projektthemen',
      hours: 13 + 40 / 60,
      rateCents: 4000,
      amountCents: 54667
    }],
    invoiceNumber,
    issueDate: '2024-11-03',
    year: 2024,
    month: 10,
    clientName: 'Example Client A',
    clientAddress: exampleAddressText,
    vatRateBasisPoints: 1900,
    netAmountCents: 100000,
    vatAmountCents: 19000,
    grossAmountCents: 119000,
    paymentPeriodDays: 30,
    clientId
  }
}

export async function invoiceByNumber(number: string) {
  const row = await db.select().from(invoices).where(eq(invoices.number, number)).get()
  expect(row).toBeDefined()
  return row as typeof invoices.$inferSelect
}

// Inserts a minimal solidtime draft directly, so tests can drive the
// finalization and sending chain without mocking the solidtime API.
export async function createSolidtimeDraft(clientId: number) {
  const businessRow = (await db.select().from(business).get())!
  const clientRow = (await db.select().from(clients).where(eq(clients.id, clientId)).get())!
  const [draft] = await db.insert(invoices).values({
    source: 'solidtime',
    clientId,
    business: businessRow,
    client: {
      name: clientRow.name,
      address: clientRow.address,
      // The draft snapshot requires the solidtime fields; the seeded client
      // row itself stays pdf-billed with those columns NULL.
      solidtimeClientId: '00000000-0000-4000-8000-000000000000',
      invoiceRecipientEmail: 'client@example.com'
    },
    currency: 'EUR',
    hourlyRateCents: 10000,
    vatRateBasisPoints: 1900,
    netAmountCents: 100000,
    vatAmountCents: 19000,
    grossAmountCents: 119000,
    year: 2024,
    month: 10,
    status: 'draft'
  }).returning()
  return draft!
}
