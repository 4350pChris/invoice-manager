import { today } from '@internationalized/date'
import { db } from '@nuxthub/db'
import { eq } from 'drizzle-orm'
import { invoiceCounters, invoices } from '#server/db/schema/invoices'
import { documents } from '~~/server/db/schema/documents'
import { getInvoice } from './queries'
import { getNextInvoiceSequence } from './numbering'

export async function finalizeInvoice(id: number) {
  return db.transaction(async (tx) => {
    const invoice = await getInvoice(id, tx)
    if (!invoice) {
      throw createError({ statusCode: 404, message: 'Invoice not found' })
    }

    if (invoice.status !== 'draft') {
      return invoice
    }

    const issueDate = today('Europe/Berlin')
    const { year } = issueDate

    const lastSequence = await getNextInvoiceSequence(year, tx)
    await tx.insert(invoiceCounters).values({ year, lastSequence })
      .onConflictDoUpdate({ target: invoiceCounters.year, set: { lastSequence } })

    const details = {
      number: `${lastSequence}/${year}`,
      issueDate: issueDate.toString(),
      paymentDueDate: issueDate.add({ days: invoice.business.paymentTermDays }).toString(),
      status: 'finalized' as const
    }

    await tx.update(invoices).set(details).where(eq(invoices.id, invoice.id))
    return { ...invoice, ...details }
  })
}

export async function createInvoiceDocument(id: number, pdf: Buffer) {
  return db.transaction(async (tx) => {
    const invoice = await getInvoice(id, tx)
    if (!invoice) {
      throw createError({ statusCode: 404, message: 'Invoice not found' })
    }

    if (invoice.documentId !== null) {
      return invoice
    }

    if (invoice.status !== 'finalized') {
      throw createError({ statusCode: 409, message: 'Only finalized invoices can have a document attached' })
    }

    const document = await tx.insert(documents).values({
      filename: `Rechnung_${invoice.number.replace('/', '-')}.pdf`,
      data: pdf
    }).returning().get()

    await tx.update(invoices).set({ documentId: document.id }).where(eq(invoices.id, invoice.id))

    return { ...invoice, documentId: document.id }
  })
}
