import { db } from '@nuxthub/db'
import { eq } from 'drizzle-orm'
import { invoices } from '#server/db/schema/invoices'
import { documents } from '#server/db/schema/documents'
import { invoiceEmails } from '#server/db/schema/invoice-emails'
import { createSmtpClient } from '#server/integrations/smtp/client'
import { getInvoice } from './queries'

export async function sendInvoice(id: number) {
  const smtp = createSmtpClient()
  const invoice = await getInvoice(id)
  if (!invoice) {
    throw createError({ statusCode: 404, message: 'Invoice not found' })
  }
  if (invoice.source === 'solidtime' && invoice.status === 'sent') {
    return invoice
  }
  if (invoice.source !== 'solidtime' || invoice.status !== 'finalized' || invoice.documentId === null || !invoice.client.invoiceRecipientEmail) {
    throw createError({ statusCode: 409, message: 'Invoice is not ready to send' })
  }

  const document = await db.select().from(documents).where(eq(documents.id, invoice.documentId)).get()
  if (!document) {
    throw createError({ statusCode: 404, message: 'Invoice PDF not found' })
  }

  const period = new Intl.DateTimeFormat('de-DE', { month: 'long', year: 'numeric', timeZone: 'UTC' })
    .format(new Date(Date.UTC(invoice.billingPeriod.year, invoice.billingPeriod.month - 1)))
  const email = await db.insert(invoiceEmails).values({
    invoiceId: id,
    recipient: invoice.client.invoiceRecipientEmail,
    subject: `Rechnung für ${period}`,
    body: `Anbei die Rechnung für ${period}`,
    createdAt: new Date().toISOString(),
    status: 'pending'
  }).onConflictDoNothing().returning().get()
  if (!email) {
    const currentInvoice = await getInvoice(id)
    if (currentInvoice?.status === 'sent') {
      return currentInvoice
    }
    throw createError({ statusCode: 409, message: 'Invoice email delivery is pending or uncertain' })
  }

  const result = await smtp.sendMail({
    to: email.recipient,
    subject: email.subject,
    text: email.body,
    attachments: [{ filename: document.filename, content: document.data }]
  }).catch(async (error: unknown) => {
    const errorCode = error instanceof Error && 'code' in error ? String(error.code) : 'UNKNOWN'
    const status = ['EAUTH', 'EENVELOPE'].includes(errorCode) ? 'failed' : 'unknown'
    await db.update(invoiceEmails).set({ status, errorCode }).where(eq(invoiceEmails.id, email.id))
    throw createError({ statusCode: 502, message: status === 'failed' ? 'Invoice email failed' : 'Invoice email delivery is uncertain' })
  })

  await db.batch([
    db.update(invoiceEmails).set({ status: 'sent', messageId: result.messageId }).where(eq(invoiceEmails.id, email.id)),
    db.update(invoices).set({ status: 'sent' }).where(eq(invoices.id, id))
  ])
  return { ...invoice, status: 'sent' as const }
}
