import { businessSettingsDocumentSchema, businessSettingsSchema, clientSettingsDocumentSchema, clientSettingsSchema } from '#shared/schemas/settings'
import { defineModel } from '#server/database/model'

export const businessSettings = defineModel({ collection: 'settings', schema: businessSettingsSchema, documentSchema: businessSettingsDocumentSchema })
export const clients = defineModel({ collection: 'clients', schema: clientSettingsSchema, documentSchema: clientSettingsDocumentSchema })
