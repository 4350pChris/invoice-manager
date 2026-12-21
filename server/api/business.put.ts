import { businessSchema } from '#shared/schemas/business'
import { business } from '#server/modules/business/model'

export default defineEventHandler(async (event) => {
  const settings = await readValidatedBody(event, businessSchema.parse)

  return { settings: await business.saveById('business', settings) }
})
