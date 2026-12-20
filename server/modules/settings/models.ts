import { businessSettingsSchema, clientSettingsSchema } from '#shared/schemas/settings'
import { defineModel } from '#server/database/model'

export const businessSettings = defineModel({ collection: 'settings', schema: businessSettingsSchema })
export const clients = defineModel({ collection: 'clients', schema: clientSettingsSchema })
