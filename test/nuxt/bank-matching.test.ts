import { eq } from 'drizzle-orm'
import { beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'
import { db } from '@nuxthub/db'
import { bankConnections, ignoredBankTransactions } from '../../server/db/schema/bank'
import { expenses } from '../../server/db/schema/expenses'
import { invoices } from '../../server/db/schema/invoices'
import {
  autoApplyUniqueMatches,
  ignoreCredit,
  listSentPayouts,
  listSuggestions
} from '../../server/modules/banking/matching'
import { exampleAddress, seedClient } from './database'

const enablebanking = vi.hoisted(() => ({ getTransactions: vi.fn() }))
vi.mock('#server/integrations/enablebanking/client', () => ({ getTransactions: enablebanking.getTransactions }))

let clientAId: number
beforeAll(async () => {
  clientAId = await seedClient('Example Client A')
})

beforeEach(async () => {
  await db.delete(ignoredBankTransactions)
  await db.delete(expenses)
  await db.delete(invoices)
  await db.delete(bankConnections)
  vi.clearAllMocks()
})

async function seedConnection() {
  await db.insert(bankConnections).values({
    aspspName: 'Trade Republic',
    aspspCountry: 'DE',
    state: 'state-1',
    status: 'authorized',
    sessionId: 'sess-1',
    accounts: [{ uid: 'acc-1', iban: null, name: null, currency: 'EUR' }],
    createdAt: new Date().toISOString()
  })
}

function credit({ amount = '1234.56', ...overrides }: { amount?: string } & Record<string, unknown> = {}) {
  return {
    transaction_amount: { currency: 'EUR', amount },
    credit_debit_indicator: 'CRDT',
    status: 'BOOK',
    entry_reference: 'ref-1',
    booking_date: '2026-06-01',
    debtor: { name: 'Example Client A' },
    debtor_account: { iban: 'DE00 0000 0000 0000 0000 00' },
    remittance_information: ['Invoice JU-1'],
    ...overrides
  }
}

async function seedInvoice(values: Partial<typeof invoices.$inferInsert> = {}) {
  const [row] = await db.insert(invoices).values({
    source: 'junico',
    clientId: clientAId,
    business: { name: 'Example Business', address: exampleAddress },
    client: { name: 'Example Client A', address: exampleAddress },
    currency: 'EUR',
    vatRateBasisPoints: 0,
    netAmountCents: 100000,
    vatAmountCents: 0,
    grossAmountCents: 100000,
    year: 2026,
    month: 5,
    status: 'sent',
    number: 'JU-1',
    issueDate: '2026-05-01',
    ...values
  }).returning().all()
  return row!
}

async function seedFee(invoiceId: number, grossAmountCents: number, invoiceNumber = 'FEE-1') {
  await db.insert(expenses).values({
    invoiceNumber,
    relatedInvoiceId: invoiceId,
    relatedInvoiceNumber: 'JU-1',
    issueDate: '2026-05-01',
    year: 2026,
    month: 5,
    feeBaseCents: 100000,
    feePercent: 500,
    netAmountCents: 5600,
    vatAmountCents: 1064,
    grossAmountCents
  })
}

describe('listSentPayouts', () => {
  it('uses the gross amount for non-Junico invoices', async () => {
    const invoice = await seedInvoice({ source: 'direct' })

    expect(await listSentPayouts())
      .toEqual([{ id: invoice.id, number: 'JU-1', expectedPayoutCents: 100000 }])
  })

  it('subtracts a linked Community Fee for Junico invoices', async () => {
    const invoice = await seedInvoice({ number: 'JU-2' })
    await seedFee(invoice.id, 6664)

    expect(await listSentPayouts())
      .toEqual([{ id: invoice.id, number: 'JU-2', expectedPayoutCents: 93336 }])
  })

  it('skips Junico invoices without a linked fee and paid invoices', async () => {
    await seedInvoice({ number: 'JU-3' })
    await seedInvoice({ number: 'JU-4', status: 'paid', paymentDate: '2026-06-02' })

    expect(await listSentPayouts()).toEqual([])
  })
})

describe('listSuggestions', () => {
  it('keeps only completed credits and prefixes the account id', async () => {
    await seedConnection()
    enablebanking.getTransactions.mockResolvedValue({
      transactions: [
        credit(),
        credit({ credit_debit_indicator: 'DBIT' }),
        credit({ status: 'PDNG' }),
        // Trade Republic sends no entry_reference; date+amount stand in.
        credit({ entry_reference: undefined }),
        credit({ booking_date: undefined }),
        credit({ amount: '0.00' }),
        credit({ amount: '10.00', entry_reference: 'ref-2', booking_date: '2026-06-02' })
      ]
    })

    const transactions = await listSuggestions()

    expect(transactions.map(entry => entry.transaction.externalId).sort())
      .toEqual(['acc-1:2026-06-01:123456', 'acc-1:ref-1', 'acc-1:ref-2'])
    expect(transactions[0]!.transaction).toMatchObject({
      amountCents: 123456,
      debtorName: 'Example Client A',
      description: 'Invoice JU-1'
    })
  })

  it('follows continuation pages', async () => {
    await seedConnection()
    enablebanking.getTransactions
      .mockResolvedValueOnce({ transactions: [credit()], continuation_key: 'next-page' })
      .mockResolvedValueOnce({ transactions: [credit({ entry_reference: 'ref-2' })] })

    const transactions = await listSuggestions()

    expect(transactions).toHaveLength(2)
    expect(enablebanking.getTransactions).toHaveBeenLastCalledWith('acc-1', { continuationKey: 'next-page' })
  })

  it('hides dismissed references', async () => {
    await seedConnection()
    await ignoreCredit('acc-1:ref-1')
    enablebanking.getTransactions.mockResolvedValue({ transactions: [credit()] })

    const transactions = await listSuggestions()

    expect(transactions).toEqual([])
  })

  it('pairs a credit with the sent invoices of the same amount', async () => {
    await seedConnection()
    const invoice = await seedInvoice({ source: 'direct' })
    enablebanking.getTransactions.mockResolvedValue({
      transactions: [credit({ amount: '1000.00', entry_reference: 'ref-1' })]
    })

    const transactions = await listSuggestions()

    expect(transactions[0]!.candidates)
      .toEqual([{ id: invoice.id, number: 'JU-1', expectedPayoutCents: 100000 }])
  })

  it('lists every equal invoice when the amount is ambiguous', async () => {
    await seedConnection()
    const first = await seedInvoice({ source: 'direct', number: 'DI-1' })
    const second = await seedInvoice({ source: 'direct', number: 'DI-2' })
    enablebanking.getTransactions.mockResolvedValue({
      transactions: [credit({ amount: '1000.00' })]
    })

    const transactions = await listSuggestions()

    expect(transactions[0]!.candidates.map(payout => payout.id).sort())
      .toEqual([first.id, second.id].sort())
  })
})

describe('autoApplyUniqueMatches', () => {
  it('marks an invoice paid when a credit matches exactly one payout', async () => {
    await seedConnection()
    const invoice = await seedInvoice()
    await seedFee(invoice.id, 6664)
    enablebanking.getTransactions.mockResolvedValue({
      transactions: [credit({ amount: '933.36', booking_date: '2026-06-05' })]
    })

    expect(await autoApplyUniqueMatches()).toEqual({ applied: 1, dated: 0 })
    const paid = (await db.select().from(invoices).where(eq(invoices.id, invoice.id)).get())!
    expect(paid).toMatchObject({ status: 'paid', paymentDate: '2026-06-05' })
  })

  it('leaves ambiguous amounts and credits without candidates alone', async () => {
    await seedConnection()
    await seedInvoice({ source: 'direct', number: 'DI-1' })
    await seedInvoice({ source: 'direct', number: 'DI-2' })
    await seedInvoice({ source: 'direct', number: 'DI-3', grossAmountCents: 77777 })
    enablebanking.getTransactions.mockResolvedValue({
      transactions: [
        credit({ amount: '1000.00' }),
        credit({ amount: '5.00', entry_reference: 'ref-2' })
      ]
    })

    expect(await autoApplyUniqueMatches()).toEqual({ applied: 0, dated: 0 })
    const rows = await db.select().from(invoices).all()
    expect(rows.every(row => row.status === 'sent')).toBe(true)
  })

  it('ignores dismissed references', async () => {
    await seedConnection()
    await seedInvoice({ source: 'direct' })
    await ignoreCredit('acc-1:ref-1')
    enablebanking.getTransactions.mockResolvedValue({ transactions: [credit({ amount: '1000.00' })] })

    expect(await autoApplyUniqueMatches()).toEqual({ applied: 0, dated: 0 })
  })

  it('applies a duplicate credit only once', async () => {
    await seedConnection()
    await seedInvoice({ source: 'direct' })
    enablebanking.getTransactions.mockResolvedValue({
      transactions: [credit({ amount: '1000.00' }), credit({ amount: '1000.00', entry_reference: 'ref-2' })]
    })

    // The second credit still sees the stale payout list, but payInvoice
    // refuses the already paid invoice.
    expect(await autoApplyUniqueMatches()).toEqual({ applied: 1, dated: 0 })
  })
})

describe('backfilling payment dates', () => {
  it('dates an imported paid invoice from an unambiguous credit', async () => {
    await seedConnection()
    await seedInvoice({ source: 'direct', status: 'paid' })
    enablebanking.getTransactions.mockResolvedValue({ transactions: [credit({ amount: '1000.00' })] })

    expect(await autoApplyUniqueMatches()).toEqual({ applied: 0, dated: 1 })
    const [row] = await db.select().from(invoices).all()
    expect(row).toMatchObject({ status: 'paid', paymentDate: '2026-06-01' })
  })

  it('leaves dates blank when the amount is ambiguous across invoices', async () => {
    await seedConnection()
    await seedInvoice({ source: 'direct', status: 'paid' })
    await seedInvoice({ source: 'direct', number: 'DI-2' })
    enablebanking.getTransactions.mockResolvedValue({ transactions: [credit({ amount: '1000.00' })] })

    expect(await autoApplyUniqueMatches()).toEqual({ applied: 1, dated: 0 })
    const [paid] = await db.select().from(invoices).all().then(rows => rows.filter(row => row.status === 'paid'))
    expect(paid).toMatchObject({ paymentDate: null })
  })

  it('leaves dates blank when two imported invoices share the amount', async () => {
    await seedConnection()
    await seedInvoice({ source: 'direct', status: 'paid' })
    await seedInvoice({ source: 'direct', number: 'DI-2', status: 'paid' })
    enablebanking.getTransactions.mockResolvedValue({ transactions: [credit({ amount: '1000.00' })] })

    expect(await autoApplyUniqueMatches()).toEqual({ applied: 0, dated: 0 })
    expect(await db.select().from(invoices).all().then(rows => rows.every(row => row.paymentDate === null))).toBe(true)
  })
})

describe('ignoreCredit', () => {
  it('stores a reference once and tolerates repeats', async () => {
    await ignoreCredit('acc-1:ref-1')
    await ignoreCredit('acc-1:ref-1')

    const rows = await db.select().from(ignoredBankTransactions).all()
    expect(rows).toHaveLength(1)
    expect(rows[0]).toMatchObject({ externalId: 'acc-1:ref-1' })
  })
})
