import { syncBankTransactions } from '#server/modules/banking/sync'

export default defineTask({
  meta: {
    name: 'sync-bank-transactions',
    description: 'Fetch new bank transactions from Enable Banking'
  },
  async run() {
    // One result shape avoids a union return that the task types reject.
    const result: { stored?: number, error?: string } = {}
    try {
      result.stored = (await syncBankTransactions()).stored
    } catch (error) {
      // No connection, expired consent, or a bank outage must not fail the
      // daily run; the next run retries.
      result.error = error instanceof Error ? error.message : 'Unknown error'
    }
    return { result }
  }
})
