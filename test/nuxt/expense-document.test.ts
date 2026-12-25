import { describe, expect, it } from 'vitest'
import { db } from '@nuxthub/db'
import { documents } from '../../server/db/schema/documents'
import { createExpense } from '../../server/modules/expenses/create'
import { setExpenseDocument } from '../../server/modules/expenses/documents'
import { eq } from 'drizzle-orm'

function payload(invoiceNumber: string) {
  return {
    invoiceNumber,
    issueDate: '2026-12-24',
    category: 'software' as const,
    netAmountCents: 2000,
    vatAmountCents: 380
  }
}

describe('setExpenseDocument', () => {
  it('stores a PDF and links it to the expense', async () => {
    const expense = await createExpense(payload('OPENAI-1'))
    const stored = await setExpenseDocument(expense.id, 'invoice.pdf', Buffer.from('pdf-bytes'))

    expect(stored.documentId).not.toBeNull()
    const document = await db.select().from(documents).where(eq(documents.id, stored.documentId as number)).get()
    expect(document).toMatchObject({ filename: 'invoice.pdf' })
  })

  it('rejects non-PDF files', async () => {
    const expense = await createExpense(payload('OPENAI-2'))

    await expect(setExpenseDocument(expense.id, 'invoice.png', Buffer.from('png')))
      .rejects.toMatchObject({ statusCode: 415 })
  })

  it('rejects unknown expenses', async () => {
    await expect(setExpenseDocument(99999, 'invoice.pdf', Buffer.from('pdf-bytes')))
      .rejects.toMatchObject({ statusCode: 404 })
  })
})
