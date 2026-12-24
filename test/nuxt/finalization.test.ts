import { Buffer } from 'node:buffer'
import { today } from '@internationalized/date'
import { eq } from 'drizzle-orm'
import { beforeAll, describe, expect, it } from 'vitest'
import { db } from '@nuxthub/db'
import { documents } from '../../server/db/schema/documents'
import { invoices } from '../../server/db/schema/invoices'
import { createInvoiceDocument, finalizeInvoice } from '../../server/modules/invoices/finalization'
import { getNextInvoiceSequence } from '../../server/modules/invoices/numbering'
import { createSolidtimeDraft } from './fixtures'
import { seedClient } from './database'

let clientAId: number

beforeAll(async () => {
  clientAId = await seedClient('Example Client A')
})

describe('finalizeInvoice', () => {
  it('finalizes a draft, assigning the next number', async () => {
    const draft = await createSolidtimeDraft(clientAId)
    const now = today('Europe/Berlin')

    const finalized = await finalizeInvoice(draft.id)

    expect(finalized).toMatchObject({
      status: 'finalized',
      number: `1/${now.year}`,
      issueDate: now.toString(),
      paymentDueDate: now.add({ days: 30 }).toString()
    })
  })

  it('keeps the number when finalizing again', async () => {
    const now = today('Europe/Berlin')
    const finalized = await finalizeInvoice(1)
    expect(finalized).toMatchObject({ number: `1/${now.year}`, status: 'finalized' })
    expect(await getNextInvoiceSequence(now.year)).toBe(2)
  })

  it('assigns fresh numbers to further drafts', async () => {
    const draft = await createSolidtimeDraft(clientAId)
    const now = today('Europe/Berlin')
    const finalized = await finalizeInvoice(draft.id)
    expect(finalized).toMatchObject({ number: `2/${now.year}` })
  })
})

describe('createInvoiceDocument', () => {
  it('rejects documents for drafts', async () => {
    const draft = await createSolidtimeDraft(clientAId)
    await expect(createInvoiceDocument(draft.id, Buffer.from('%PDF-invoice')))
      .rejects.toMatchObject({ statusCode: 409, message: 'Only finalized invoices can have a document attached' })
  })

  it('stores the invoice PDF once', async () => {
    const draft = await createSolidtimeDraft(clientAId)
    await finalizeInvoice(draft.id)
    const row = (await db.select().from(invoices).where(eq(invoices.id, draft.id)).get())!
    const pdf = Buffer.from('%PDF-invoice')

    const withDocument = await createInvoiceDocument(draft.id, pdf)
    expect(withDocument).toMatchObject({ documentId: expect.any(Number) })

    const document = await db.select().from(documents).where(eq(documents.id, withDocument.documentId!)).get()
    expect(document).toMatchObject({
      filename: `Rechnung_${row.number!.replace('/', '-')}.pdf`,
      data: pdf
    })

    const again = await createInvoiceDocument(draft.id, pdf)
    expect(again.documentId).toBe(withDocument.documentId)
  })
})
