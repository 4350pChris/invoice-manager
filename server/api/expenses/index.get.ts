import { db } from '@nuxthub/db'
import { expenseRecordSchema } from '#shared/schemas/expenses'
import { expenses } from '#server/db/schema/expenses'

export default defineEventHandler(async () => {
  const rows = await db.select().from(expenses)
  return expenseRecordSchema.array().parse(rows)
})
