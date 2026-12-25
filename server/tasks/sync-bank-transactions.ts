import { autoApplyUniqueMatches } from '#server/modules/banking/matching'

export default defineTask({
  meta: {
    name: 'sync-bank-transactions',
    description: 'Apply bank credits that uniquely match a sent invoice'
  },
  async run() {
    // One result shape avoids a union return that the task types reject.
    const result: { applied?: number, dated?: number, error?: string } = {}
    try {
      const outcome = await autoApplyUniqueMatches()
      result.applied = outcome.applied
      result.dated = outcome.dated
    } catch (error) {
      // No connection, expired consent, or a bank outage must not fail the
      // daily run; the next run retries.
      result.error = error instanceof Error ? error.message : 'Unknown error'
    }
    return { result }
  }
})
