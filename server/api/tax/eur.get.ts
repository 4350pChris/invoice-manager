import { eurQuerySchema } from '#shared/schemas/tax'
import { getEur } from '#server/modules/tax/eur-report'

export default defineEventHandler(async (event) => {
  const query = await getValidatedQuery(event, eurQuerySchema.parse)
  return getEur(query)
})
