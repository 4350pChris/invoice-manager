import { businessSettings } from '#server/modules/settings/models'

export default defineEventHandler(async () => ({
  settings: await businessSettings.findById('business')
}))
