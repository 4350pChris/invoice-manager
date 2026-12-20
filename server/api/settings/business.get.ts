import { businessSettings } from '#server/modules/settings/models'

export default defineEventHandler(() => businessSettings.findById('business'))
