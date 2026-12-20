import { clientSettingsSchema } from '#shared/schemas/settings'
import { clients } from '#server/modules/settings/models'

export default defineEventHandler(async (event) => {
  const id = getRouterParam(event, 'id')
  if (!id) {
    throw createError({ statusCode: 400, message: 'Missing client ID' })
  }

  const settings = await readValidatedBody(event, clientSettingsSchema.parse)

  return { settings: await clients.saveById(id, settings) }
})
