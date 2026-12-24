import { eq } from 'drizzle-orm'
import { expect } from 'vitest'
import { db } from '@nuxthub/db'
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
