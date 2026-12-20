import { businessSettingsSchema } from '#shared/schemas/settings'
import { businessSettings } from '#server/modules/settings/models'

export default defineEventHandler(async (event) => {
  const settings = await readValidatedBody(event, businessSettingsSchema.parse)

  return { settings: await businessSettings.saveById('business', settings) }
})
