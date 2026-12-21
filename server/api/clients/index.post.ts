import { clientSchema } from '#shared/schemas/clients'
import { clients } from '#server/modules/clients/model'

export default defineEventHandler(async (event) => {
  const settings = await readValidatedBody(event, clientSchema.parse)

  setResponseStatus(event, 201)

  return clients.create(settings)
})
