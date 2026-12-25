import { eq } from 'drizzle-orm'
import { db } from '@nuxthub/db'
import { expenseRecordSchema, type ExpenseCategory } from '#shared/schemas/expenses'
import { expenses } from '#server/db/schema/expenses'

export async function updateExpenseCategory(id: number, category: ExpenseCategory) {
  const rows = await db.update(expenses)
    .set({ category })
    .where(eq(expenses.id, id))
    .returning()
    .all()
  const row = rows[0]
  if (!row) {
    throw createError({ statusCode: 404, message: 'Expense not found' })
  }
  return expenseRecordSchema.parse(row)
}
