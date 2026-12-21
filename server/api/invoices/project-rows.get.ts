import { z } from 'zod'
import { getSolidtimeProjects, getSolidtimeTasks, getSolidtimeTimeEntries } from '#server/integrations/solidtime/client'
import { calculateInvoice } from '#server/modules/invoices/calculations'
import { groupProjectRows } from '#server/modules/invoices/project-rows'
import { clients } from '#server/modules/settings/models'

const querySchema = z.object({
  clientId: z.uuid(),
  year: z.coerce.number().int().min(1000).max(9998),
  month: z.coerce.number().int().min(1).max(12)
})

export default defineEventHandler(async (event) => {
  const { clientId, year, month } = await getValidatedQuery(event, querySchema.parse)
  const client = await clients.findById(clientId)

  if (!client) {
    throw createError({ statusCode: 404, message: 'Client not found' })
  }

  if (client.billingSource !== 'solidtime') {
    throw createError({ statusCode: 400, message: 'Client does not use Solidtime billing' })
  }

  const [entries, projects, tasks] = await Promise.all([
    getSolidtimeTimeEntries(client.solidtimeClientId, year, month),
    getSolidtimeProjects(),
    getSolidtimeTasks()
  ])

  const rows = groupProjectRows(entries, projects, tasks)

  return calculateInvoice(rows, client.hourlyRateCents, client.vatRateBasisPoints)
})
