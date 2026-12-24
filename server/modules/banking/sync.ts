import { eq } from 'drizzle-orm'
import { db } from '@nuxthub/db'
import { bankConnections, bankTransactions } from '#server/db/schema/bank'
import { getTransactions } from '#server/integrations/enablebanking/client'
import type { EnableBankingTransaction } from '#server/integrations/enablebanking/schemas'
import { getBankConnection } from './connection'

// Only completed incoming credits are relevant for matching payouts. A row
// needs a stable entry reference, a booking date, and a positive amount
// (the table rejects zero amounts).
function isStorableCredit(transaction: EnableBankingTransaction) {
  return transaction.credit_debit_indicator === 'CRDT'
    && transaction.status === 'BOOK'
    && typeof transaction.entry_reference === 'string'
    && typeof transaction.booking_date === 'string'
    && Number(transaction.transaction_amount.amount) > 0
}

function toCents(amount: string) {
  return Math.round(Number(amount) * 100)
}

export async function syncBankTransactions() {
  const connection = await getBankConnection()
  if (!connection || connection.status !== 'authorized' || !connection.sessionId) {
    throw createError({ statusCode: 409, message: 'Connect the bank before fetching transactions' })
  }
  if (connection.accessValidUntil && new Date(connection.accessValidUntil).getTime() < Date.now()) {
    throw createError({ statusCode: 409, message: 'Bank consent has expired; connect the bank again' })
  }

  const accounts = connection.accounts.filter(account => account.uid)
  if (accounts.length === 0) {
    throw createError({ statusCode: 409, message: 'The bank connection has no usable account id' })
  }

  let stored = 0
  const now = new Date().toISOString()
  for (const account of accounts) {
    stored += await fetchAccountCredits(account.uid!, now)
  }

  await db.update(bankConnections)
    .set({ lastSyncedAt: now })
    .where(eq(bankConnections.id, connection.id))

  return { stored }
}

// Pages through the full transaction history the bank returns and inserts
// the credits not stored yet. Known rows keep their match state.
async function fetchAccountCredits(accountUid: string, fetchedAt: string) {
  const credits: (typeof bankTransactions.$inferInsert)[] = []
  let continuationKey: string | undefined

  do {
    const page = await getTransactions(accountUid, { continuationKey })
    for (const transaction of page.transactions) {
      if (!isStorableCredit(transaction)) {
        continue
      }
      credits.push({
        // The entry reference is stable per account, so it is prefixed with
        // the account id to stay unique across accounts.
        externalId: `${accountUid}:${transaction.entry_reference}`,
        bookingDate: transaction.booking_date!,
        amountCents: toCents(transaction.transaction_amount.amount),
        currency: transaction.transaction_amount.currency,
        debtorName: transaction.debtor?.name ?? null,
        debtorIban: transaction.debtor_account?.iban ?? null,
        description: transaction.remittance_information?.join(' ') ?? null,
        state: 'unmatched',
        fetchedAt
      })
    }
    continuationKey = page.continuation_key ?? undefined
  } while (continuationKey)

  if (credits.length === 0) {
    return 0
  }

  const inserted = await db.insert(bankTransactions)
    .values(credits)
    .onConflictDoNothing({ target: bankTransactions.externalId })
    .returning({ id: bankTransactions.id })
    .all()
  return inserted.length
}
