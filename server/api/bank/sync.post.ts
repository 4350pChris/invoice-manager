import { syncBankTransactions } from '#server/modules/banking/sync'

// Fetching is a mutation (it stores rows), so it is a POST, not a GET.
export default defineEventHandler(async () => {
  return syncBankTransactions()
})
