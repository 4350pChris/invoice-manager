import { and, eq, isNotNull, isNull, or } from 'drizzle-orm'
import { db } from '@nuxthub/db'
import { bankConnections, ignoredBankTransactions } from '#server/db/schema/bank'
import { getTransactions } from '#server/integrations/enablebanking/client'
import type { EnableBankingTransaction } from '#server/integrations/enablebanking/schemas'
import { expenses } from '#server/db/schema/expenses'
import { invoices } from '#server/db/schema/invoices'
import { payInvoice } from '#server/modules/invoices/payment'

export interface SentPayout {
  id: number
  number: string | null
  expectedPayoutCents: number
}

// Expected payout of an invoice: its gross amount, minus the gross of a
// linked Community Fee for Junico invoices. A Junico invoice without a linked
// fee has an unknown payout; the matcher skips it until the fee is imported.
type PayoutSource = { id: number, number: string | null, source: string, grossAmountCents: number }

async function feeByInvoiceId() {
  const fees = await db.select({
    relatedInvoiceId: expenses.relatedInvoiceId,
    grossAmountCents: expenses.grossAmountCents
  }).from(expenses).where(isNotNull(expenses.relatedInvoiceId))
  return new Map(fees.map(fee => [fee.relatedInvoiceId!, fee.grossAmountCents]))
}

function payoutsFor(rows: PayoutSource[], feeByInvoice: Map<number, number>): SentPayout[] {
  return rows.flatMap((invoice) => {
    if (invoice.source !== 'junico') {
      return [{ id: invoice.id, number: invoice.number, expectedPayoutCents: invoice.grossAmountCents }]
    }
    const fee = feeByInvoice.get(invoice.id)
    return fee
      ? [{ id: invoice.id, number: invoice.number, expectedPayoutCents: invoice.grossAmountCents - fee }]
      : []
  })
}

// One select feeds both lists: sent invoices to be marked paid, and imported
// already-paid invoices without a payment date to be dated.
export async function listPayoutGroups(): Promise<{ sentPayouts: SentPayout[], undatedPayouts: SentPayout[] }> {
  const [rows, feeByInvoice] = await Promise.all([
    db.select({
      id: invoices.id,
      number: invoices.number,
      source: invoices.source,
      status: invoices.status,
      grossAmountCents: invoices.grossAmountCents
    }).from(invoices).where(or(
      eq(invoices.status, 'sent'),
      and(eq(invoices.status, 'paid'), isNull(invoices.paymentDate))
    )),
    feeByInvoiceId()
  ])
  return {
    sentPayouts: payoutsFor(rows.filter(row => row.status === 'sent'), feeByInvoice),
    undatedPayouts: payoutsFor(rows.filter(row => row.status !== 'sent'), feeByInvoice)
  }
}

export async function listSentPayouts(): Promise<SentPayout[]> {
  return (await listPayoutGroups()).sentPayouts
}

export interface BankCredit {
  externalId: string
  bookingDate: string
  amountCents: number
  currency: string
  debtorName: string | null
  debtorIban: string | null
  description: string | null
}

// Only completed incoming credits with a booking date. Trade Republic sends
// no entry_reference, so the date+amount pair stands in for it below.
function isMatchableCredit(transaction: EnableBankingTransaction) {
  return transaction.credit_debit_indicator === 'CRDT'
    && transaction.status === 'BOOK'
    && typeof transaction.booking_date === 'string'
    && Number(transaction.transaction_amount.amount) > 0
}

// Reads the credits straight from Enable Banking. Nothing is stored, so every
// call walks the bank history again.
export async function fetchCredits() {
  const connection = await db.select().from(bankConnections).limit(1).get()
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

  const credits: BankCredit[] = []
  for (const account of accounts) {
    let continuationKey: string | undefined
    do {
      const page = await getTransactions(account.uid!, { continuationKey })
      for (const transaction of page.transactions) {
        if (!isMatchableCredit(transaction)) {
          continue
        }
        const amountCents = Math.round(Number(transaction.transaction_amount.amount) * 100)
        credits.push({
          // The entry reference is stable per account. Trade Republic does
          // not send one, so the booking date and amount stand in; two
          // identical payments on one day then share a key.
          externalId: transaction.entry_reference
            ? `${account.uid}:${transaction.entry_reference}`
            : `${account.uid}:${transaction.booking_date}:${amountCents}`,
          bookingDate: transaction.booking_date!,
          amountCents,
          currency: transaction.transaction_amount.currency,
          debtorName: transaction.debtor?.name ?? null,
          debtorIban: transaction.debtor_account?.iban ?? null,
          description: transaction.remittance_information?.join(' ') ?? null
        })
      }
      continuationKey = page.continuation_key ?? undefined
    } while (continuationKey)
  }
  return credits
}

function candidatesFor(credit: BankCredit, payouts: SentPayout[]) {
  return payouts.filter(payout => payout.expectedPayoutCents === credit.amountCents)
}

async function listIgnoredExternalIds() {
  const rows = await db.select({ externalId: ignoredBankTransactions.externalId }).from(ignoredBankTransactions)
  return new Set(rows.map(row => row.externalId))
}

// Suggestions for the settings page: dismissed references stay hidden.
export async function listSuggestions() {
  const [credits, payouts, ignored] = await Promise.all([
    fetchCredits(),
    listSentPayouts(),
    listIgnoredExternalIds()
  ])
  return credits
    .filter(credit => !ignored.has(credit.externalId))
    .map(credit => ({ transaction: credit, candidates: candidatesFor(credit, payouts) }))
}

export async function ignoreCredit(externalId: string) {
  await db.insert(ignoredBankTransactions)
    .values({ externalId, createdAt: new Date().toISOString() })
    .onConflictDoNothing()
}

// Scheduled-task pass: mark invoices paid when a credit matches exactly one
// sent invoice on the amount, and fill the missing payment date of imported
// already-paid invoices from an unambiguous credit. Ambiguous and unmatched
// credits stay for manual review on the settings page.
export async function autoApplyUniqueMatches() {
  const [credits, { sentPayouts, undatedPayouts }, ignored] = await Promise.all([
    fetchCredits(),
    listPayoutGroups(),
    listIgnoredExternalIds()
  ])

  let applied = 0
  let dated = 0
  for (const credit of credits) {
    if (ignored.has(credit.externalId)) {
      continue
    }
    const sentCandidates = candidatesFor(credit, sentPayouts)
    if (sentCandidates.length === 1) {
      try {
        await payInvoice(sentCandidates[0]!.id, credit.bookingDate)
        applied += 1
      } catch {
        // Invoice already paid or no longer sent; nothing to repair.
      }
      continue
    }

    // ponytail: no claim tracking — a credit that paid a sent invoice on an
    // earlier run can still lend its date to one imported invoice. Cosmetic.
    const undatedCandidates = sentCandidates.length === 0
      ? candidatesFor(credit, undatedPayouts)
      : []
    if (undatedCandidates.length !== 1) {
      continue
    }
    const updated = await db.update(invoices)
      .set({ paymentDate: credit.bookingDate })
      .where(and(eq(invoices.id, undatedCandidates[0]!.id), isNull(invoices.paymentDate)))
      .returning({ id: invoices.id })
      .all()
    dated += updated.length
  }
  return { applied, dated }
}
