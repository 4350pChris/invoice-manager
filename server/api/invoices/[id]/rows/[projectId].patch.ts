import { z } from 'zod'
import { projectRowSchema } from '#shared/schemas/invoices'
import { updateDraftDescription } from '#server/modules/invoices/drafts'

const paramsSchema = z.object({ id: z.uuid(), projectId: z.uuid() })
const bodySchema = projectRowSchema.pick({ description: true })

export default defineEventHandler(async (event) => {
  const { id, projectId } = await getValidatedRouterParams(event, paramsSchema.parse)
  const { description } = await readValidatedBody(event, bodySchema.parse)

  return updateDraftDescription(id, projectId, description)
})
