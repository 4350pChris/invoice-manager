import { clientSettingsSchema } from '#shared/schemas/settings'
import { clients } from '#server/modules/settings/models'

export default defineEventHandler(async (event) => {
  const settings = await readValidatedBody(event, clientSettingsSchema.parse)

  setResponseStatus(event, 201)

  return clients.create(settings)
})
