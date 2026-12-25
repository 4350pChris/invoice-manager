import { createExpenseSchema } from '#shared/schemas/expenses'
import { createExpense } from '#server/modules/expenses/create'

export default defineEventHandler(async (event) => {
  const body = await readValidatedBody(event, createExpenseSchema.parse)
  return createExpense(body)
})
