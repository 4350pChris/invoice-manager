import { db } from '@nuxthub/db'
import { desc } from 'drizzle-orm'
import { expenseRecordSchema } from '#shared/schemas/expenses'
import { expenses } from '#server/db/schema/expenses'

export async function getExpenses() {
  const rows = await db.select().from(expenses)
    // ponytail: newest period first, matching the table's default sort
    .orderBy(desc(expenses.year), desc(expenses.month), desc(expenses.id))
  return expenseRecordSchema.array().parse(rows)
}
