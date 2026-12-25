import { expenseCategoryUpdateSchema } from '#shared/schemas/expenses'
import { idParamsSchema } from '#server/utils/router-params'
import { updateExpenseCategory } from '#server/modules/expenses/update'

export default defineEventHandler(async (event) => {
  const { id } = await getValidatedRouterParams(event, idParamsSchema.parse)
  const body = await readValidatedBody(event, expenseCategoryUpdateSchema.parse)
  return updateExpenseCategory(id, body.category)
})
