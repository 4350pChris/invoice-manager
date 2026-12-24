import { getBankConnection } from '#server/modules/banking/connection'

export default defineEventHandler(async () => {
  return { connection: await getBankConnection() }
})
