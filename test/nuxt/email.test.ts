import { Buffer } from 'node:buffer'
import { eq } from 'drizzle-orm'
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest'
import { db } from '@nuxthub/db'
import { invoices } from '../../server/db/schema/invoices'
import { invoiceEmails } from '../../server/db/schema/invoice-emails'
import { createInvoiceDocument, finalizeInvoice } from '../../server/modules/invoices/finalization'
import { sendInvoice } from '../../server/modules/invoices/email'
import { approveImport } from '../../server/modules/imports/approval'
import { createSolidtimeDraft, directPayload, importFile, invoiceByNumber } from './fixtures'
import { seedClient } from './database'

const { sendMail } = vi.hoisted(() => ({ sendMail: vi.fn() }))
vi.mock('#server/integrations/smtp/client', () => ({ createSmtpClient: () => ({ sendMail }) }))

let clientAId: number

beforeAll(async () => {
  clientAId = await seedClient('Example Client A')
})

afterEach(() => {
  sendMail.mockReset()
})

function messageFor(number: string | null) {
  return {
    recipient: 'client@example.com',
    subject: `Invoice ${number}`,
    body: 'Please find the invoice attached.'
  }
}

describe('sendInvoice', () => {
  it('rejects unknown invoices', async () => {
    await expect(sendInvoice(99999, messageFor(null)))
      .rejects.toMatchObject({ statusCode: 404 })
  })

  it('rejects invoices without a document', async () => {
    const draft = await createSolidtimeDraft(clientAId)
    await finalizeInvoice(draft.id)

    await expect(sendInvoice(draft.id, messageFor('1/2024')))
      .rejects.toMatchObject({ statusCode: 409, message: 'Invoice is not ready to send' })
  })

  it('sends the PDF and records the email', async () => {
    sendMail.mockResolvedValue({ messageId: 'test-message-id' })
    const draft = await createSolidtimeDraft(clientAId)
    await finalizeInvoice(draft.id)
    await createInvoiceDocument(draft.id, Buffer.from('%PDF-invoice'))
    const row = (await db.select().from(invoices).where(eq(invoices.id, draft.id)).get())!
    const message = messageFor(row.number)

    const sent = await sendInvoice(draft.id, message)

    expect(sent).toMatchObject({ status: 'sent' })
    expect(sendMail).toHaveBeenCalledTimes(1)
    expect(sendMail).toHaveBeenCalledWith(expect.objectContaining({
      to: message.recipient,
      subject: message.subject,
      text: message.body,
      attachments: [{
        filename: `Rechnung_${row.number!.replace('/', '-')}.pdf`,
        content: expect.anything()
      }]
    }))
    const email = await db.select().from(invoiceEmails).where(eq(invoiceEmails.invoiceId, draft.id)).get()
    expect(email).toMatchObject({ status: 'sent', messageId: 'test-message-id' })
    expect((await invoiceByNumber(row.number!)).status).toBe('sent')
  })

  it('records failures and leaves the invoice unsent', async () => {
    sendMail.mockRejectedValue(Object.assign(new Error('connect ECONNREFUSED'), { code: 'ECONNREFUSED' }))
    const draft = await createSolidtimeDraft(clientAId)
    await finalizeInvoice(draft.id)
    await createInvoiceDocument(draft.id, Buffer.from('%PDF-invoice'))
    const row = (await db.select().from(invoices).where(eq(invoices.id, draft.id)).get())!

    await expect(sendInvoice(draft.id, messageFor(row.number)))
      .rejects.toMatchObject({ statusCode: 502, message: 'Invoice email failed' })

    const email = await db.select().from(invoiceEmails).where(eq(invoiceEmails.invoiceId, draft.id)).get()
    expect(email).toMatchObject({ status: 'failed', errorCode: 'ECONNREFUSED' })
    expect(row.status).toBe('finalized')
  })

  it('returns the invoice when it was already sent', async () => {
    const sentRow = (await db.select().from(invoices).where(eq(invoices.status, 'sent')).get())!
    const result = await sendInvoice(sentRow.id, messageFor(sentRow.number))
    expect(result).toMatchObject({ status: 'sent' })
    expect(sendMail).not.toHaveBeenCalled()
  })

  it('never sends imported invoices', async () => {
    await approveImport(importFile, directPayload('1/2025', clientAId))
    const imported = await invoiceByNumber('1/2025')

    await expect(sendInvoice(imported.id, messageFor(imported.number)))
      .rejects.toMatchObject({ statusCode: 409, message: 'Invoice is not ready to send' })
    expect(sendMail).not.toHaveBeenCalled()
  })
})
