import { ustvaQuerySchema } from '#shared/schemas/tax'
import { getUstva } from '#server/modules/tax/ustva-report'

export default defineEventHandler(async (event) => {
  const query = await getValidatedQuery(event, ustvaQuerySchema.parse)
  return getUstva(query)
})
