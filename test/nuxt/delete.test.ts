import { eq } from 'drizzle-orm'
import { beforeAll, describe, expect, it } from 'vitest'
import { db } from '@nuxthub/db'
import { invoiceRows, invoices } from '../../server/db/schema/invoices'
import { invoiceEmails } from '../../server/db/schema/invoice-emails'
import { documents } from '../../server/db/schema/documents'
import { approveImport } from '../../server/modules/imports/approval'
import { deleteInvoice } from '../../server/modules/invoices/delete'
import { getInvoice } from '../../server/modules/invoices/queries'
import { seedClient } from './database'
import { directPayload, importFile, invoiceByNumber } from './fixtures'

let clientAId: number

beforeAll(async () => {
  clientAId = await seedClient('Example Client A')
})

describe('deleteInvoice', () => {
  it('deletes an approved invoice and frees its number', async () => {
    await approveImport(importFile, directPayload('5/2024', clientAId))
    const invoice = await invoiceByNumber('5/2024')
    const documentId = invoice.documentId
    expect(documentId).not.toBeNull()

    await db.insert(invoiceEmails).values({
      invoiceId: invoice.id,
      recipient: 'client@example.com',
      subject: 'Invoice 5/2024',
      body: 'dummy',
      createdAt: '2024-11-03T10:00:00.000Z',
      status: 'sent'
    })

    expect(await deleteInvoice(invoice.id)).toBe(true)
    expect(await deleteInvoice(invoice.id)).toBe(false)
    expect(await getInvoice(invoice.id)).toBeNull()
    expect(await db.select().from(invoiceRows).where(eq(invoiceRows.invoiceId, invoice.id))).toHaveLength(0)
    expect(await db.select().from(invoiceEmails).where(eq(invoiceEmails.invoiceId, invoice.id))).toHaveLength(0)
    expect(await db.select().from(documents).where(eq(documents.id, documentId as number)).get()).toBeUndefined()
    expect(await db.select().from(invoices).where(eq(invoices.id, invoice.id)).get()).toBeUndefined()

    // The freed number can be used again by a re-import.
    const recreated = await approveImport(importFile, directPayload('5/2024', clientAId))
    expect(recreated.invoice).not.toBeNull()
  })
})
