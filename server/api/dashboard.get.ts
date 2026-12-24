import { dashboardQuerySchema } from '#shared/schemas/dashboard'
import { getDashboard } from '#server/modules/dashboard/report'

export default defineEventHandler(async (event) => {
  const query = await getValidatedQuery(event, dashboardQuerySchema.parse)
  return getDashboard(query)
})
