import { business } from '#server/modules/business/model'

export default defineEventHandler(async () => ({
  settings: await business.findById('business')
}))
