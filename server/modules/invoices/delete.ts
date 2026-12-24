import { eq } from 'drizzle-orm'
import { db } from '@nuxthub/db'
import { documents } from '#server/db/schema/documents'
import { expenses } from '#server/db/schema/expenses'
import { invoiceEmails } from '#server/db/schema/invoice-emails'
import { invoices } from '#server/db/schema/invoices'

export async function deleteInvoice(id: number): Promise<boolean> {
  return db.transaction(async (tx) => {
    const invoice = await tx.select({ documentId: invoices.documentId })
      .from(invoices)
      .where(eq(invoices.id, id))
      .get()
    if (!invoice) {
      return false
    }

    // invoice_rows and invoice_time_entries go with the invoice through
    // their ON DELETE CASCADE foreign keys.
    await tx.delete(invoiceEmails).where(eq(invoiceEmails.invoiceId, id))
    await tx.update(expenses)
      .set({ relatedInvoiceId: null, relatedInvoiceNumber: null })
      .where(eq(expenses.relatedInvoiceId, id))
    await tx.delete(invoices).where(eq(invoices.id, id))

    // The stored PDF is unreachable without its invoice; drop it unless an
    // expense still references the same document.
    if (invoice.documentId !== null) {
      const referencedByExpense = await tx.select({ id: expenses.id })
        .from(expenses)
        .where(eq(expenses.documentId, invoice.documentId))
        .get()
      if (!referencedByExpense) {
        await tx.delete(documents).where(eq(documents.id, invoice.documentId))
      }
    }

    return true
  })
}
