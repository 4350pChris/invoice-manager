import { db } from '@nuxthub/db'
import { eq } from 'drizzle-orm'
import { invoices } from '#server/db/schema/invoices'
import { documents } from '#server/db/schema/documents'
import { invoiceEmails } from '#server/db/schema/invoice-emails'
import { createSmtpClient } from '#server/integrations/smtp/client'
import type { InvoiceEmail } from '#shared/schemas/invoices'
import { getInvoice } from './queries'

export async function sendInvoice(id: number, message: InvoiceEmail) {
  const smtp = createSmtpClient()
  const invoice = await getInvoice(id)
  if (!invoice) {
    throw createError({ statusCode: 404, message: 'Invoice not found' })
  }
  if (invoice.source === 'solidtime' && invoice.status === 'sent') {
    return invoice
  }
  if (invoice.source !== 'solidtime' || invoice.status !== 'finalized' || invoice.documentId === null) {
    throw createError({ statusCode: 409, message: 'Invoice is not ready to send' })
  }

  const document = await db.select().from(documents).where(eq(documents.id, invoice.documentId)).get()
  if (!document) {
    throw createError({ statusCode: 404, message: 'Invoice PDF not found' })
  }

  const email = {
    invoiceId: id,
    ...message,
    createdAt: new Date().toISOString()
  }

  const result = await smtp.sendMail({
    to: email.recipient,
    bcc: email.bcc,
    subject: email.subject,
    text: email.body,
    attachments: [{ filename: document.filename, content: document.data }]
  }).catch(async (error: unknown) => {
    const errorCode = error instanceof Error && 'code' in error ? String(error.code) : 'UNKNOWN'
    await db.insert(invoiceEmails).values({ ...email, status: 'failed', errorCode })
    throw createError({ statusCode: 502, message: 'Invoice email failed' })
  })

  await db.batch([
    db.insert(invoiceEmails).values({ ...email, status: 'sent', messageId: result.messageId }),
    db.update(invoices).set({ status: 'sent' }).where(eq(invoices.id, id))
  ])
  return { ...invoice, status: 'sent' as const }
}
