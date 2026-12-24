import { disconnectBankConnection } from '#server/modules/banking/connection'

export default defineEventHandler(async () => {
  await disconnectBankConnection()
  return { ok: true }
})
