import { type BusinessSettings, type ClientSettings, businessSettingsSchema, clientSettingsSchema } from '#shared/schemas/settings'
import { defineModel } from '#server/database/model'

const businessSettings = defineModel({ collection: 'settings', schema: businessSettingsSchema })
const clients = defineModel({ collection: 'clients', schema: clientSettingsSchema })

export async function getBusinessSettings() {
  return businessSettings.findById('business')
}

export async function saveBusinessSettings(settings: BusinessSettings) {
  return businessSettings.saveById('business', settings)
}

export async function getClientSettings() {
  return clients.findById('beispiel')
}

export async function saveClientSettings(settings: ClientSettings) {
  return clients.saveById('beispiel', settings)
}
