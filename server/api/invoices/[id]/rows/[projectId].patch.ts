import { z } from 'zod'
import { idParamsSchema } from '#server/utils/router-params'
import { projectRowSchema } from '#shared/schemas/invoices'
import { updateDraftDescription } from '#server/modules/invoices/drafts'

const paramsSchema = idParamsSchema.extend({ projectId: z.uuid() })
const bodySchema = projectRowSchema.pick({ description: true })

export default defineEventHandler(async (event) => {
  const { id, projectId } = await getValidatedRouterParams(event, paramsSchema.parse)
  const { description } = await readValidatedBody(event, bodySchema.parse)

  return updateDraftDescription(id, projectId, description)
})
