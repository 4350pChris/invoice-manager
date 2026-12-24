import { listSuggestions } from '#server/modules/banking/matching'

export default defineEventHandler(async () => {
  return { transactions: await listSuggestions() }
})
