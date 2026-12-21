import { clientSchema } from '#shared/schemas/clients'
import { clients } from '#server/modules/clients/model'

export default defineEventHandler(async (event) => {
  const id = getRouterParam(event, 'id')
  if (!id) {
    throw createError({ statusCode: 400, message: 'Missing client ID' })
  }

  const settings = await readValidatedBody(event, clientSchema.parse)

  return { settings: await clients.saveById(id, settings) }
})
