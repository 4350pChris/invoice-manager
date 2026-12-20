import { clients } from '#server/modules/settings/models'

export default defineEventHandler(async () => ({
  settings: await clients.findById('beispiel')
}))
