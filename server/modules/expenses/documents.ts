import { eq } from 'drizzle-orm'
import { db } from '@nuxthub/db'
import { expenseRecordSchema, type ExpenseRecord } from '#shared/schemas/expenses'
import { expenses } from '#server/db/schema/expenses'
import { storeDocument } from '#server/modules/documents'

export async function setExpenseDocument(id: number, filename: string, data: Buffer): Promise<ExpenseRecord> {
  if (!filename.endsWith('.pdf')) {
    throw createError({ statusCode: 415, message: 'Only PDF documents are supported' })
  }

  const existing = await db.select({ id: expenses.id }).from(expenses).where(eq(expenses.id, id)).get()
  if (!existing) {
    throw createError({ statusCode: 404, message: 'Expense not found' })
  }

  // Re-pointing replaces the link; the old document row stays orphaned.
  const document = await storeDocument(db, filename, data)
  const expense = await db.update(expenses)
    .set({ documentId: document.id })
    .where(eq(expenses.id, id))
    .returning()
    .get()
  if (!expense) {
    throw createError({ statusCode: 404, message: 'Expense not found' })
  }
  return expenseRecordSchema.parse(expense)
}
