import { beforeEach, describe, expect, it, vi } from 'vitest'
import { db } from '@nuxthub/db'
import { bankConnections, bankTransactions } from '../../server/db/schema/bank'
import { syncBankTransactions } from '../../server/modules/banking/sync'

const enablebanking = vi.hoisted(() => ({ getTransactions: vi.fn() }))
vi.mock('#server/integrations/enablebanking/client', () => ({ getTransactions: enablebanking.getTransactions }))

async function seedConnection(overrides: Partial<typeof bankConnections.$inferInsert> = {}) {
  const [row] = await db.insert(bankConnections).values({
    aspspName: 'Trade Republic',
    aspspCountry: 'DE',
    state: 'state-1',
    status: 'authorized',
    sessionId: 'sess-1',
    accounts: [{ uid: 'acc-1', iban: null, name: null, currency: 'EUR' }],
    createdAt: new Date().toISOString(),
    ...overrides
  }).returning().all()
  return row!
}

function credit(overrides: Record<string, unknown> = {}) {
  return {
    transaction_amount: { currency: 'EUR', amount: '1234.56' },
    credit_debit_indicator: 'CRDT',
    status: 'BOOK',
    entry_reference: 'ref-1',
    booking_date: '2026-06-01',
    debtor: { name: 'Example Client' },
    debtor_account: { iban: 'DE00 0000 0000 0000 0000 00' },
    remittance_information: ['Invoice 2026-1'],
    ...overrides
  }
}

beforeEach(async () => {
  await db.delete(bankTransactions)
  await db.delete(bankConnections)
  vi.clearAllMocks()
})

describe('syncBankTransactions', () => {
  it('stores only completed credits with the account-prefixed external id', async () => {
    await seedConnection()
    enablebanking.getTransactions.mockResolvedValue({
      transactions: [
        credit(),
        credit({ credit_debit_indicator: 'DBIT' }),
        credit({ status: 'PDNG' }),
        credit({ entry_reference: undefined }),
        credit({ booking_date: undefined }),
        credit({ amount: '0.00' }),
        credit({ amount: '10.00', entry_reference: 'ref-2', booking_date: '2026-06-02' })
      ]
    })

    const { stored } = await syncBankTransactions()

    expect(stored).toBe(2)
    const rows = await db.select().from(bankTransactions).all()
    expect(rows.map(row => row.externalId).sort()).toEqual(['acc-1:ref-1', 'acc-1:ref-2'])
    expect(rows[0]).toMatchObject({
      bookingDate: '2026-06-01',
      amountCents: 123456,
      currency: 'EUR',
      debtorName: 'Example Client',
      debtorIban: 'DE00 0000 0000 0000 0000 00',
      description: 'Invoice 2026-1',
      state: 'unmatched'
    })
  })

  it('follows continuation pages', async () => {
    await seedConnection()
    enablebanking.getTransactions
      .mockResolvedValueOnce({ transactions: [credit()], continuation_key: 'next-page' })
      .mockResolvedValueOnce({ transactions: [credit({ entry_reference: 'ref-2' })] })

    const { stored } = await syncBankTransactions()

    expect(stored).toBe(2)
    expect(enablebanking.getTransactions).toHaveBeenCalledTimes(2)
    expect(enablebanking.getTransactions).toHaveBeenLastCalledWith('acc-1', { continuationKey: 'next-page' })
  })

  it('keeps stored rows and their match state', async () => {
    await seedConnection()
    await db.insert(bankTransactions).values({
      externalId: 'acc-1:ref-1',
      bookingDate: '2026-06-01',
      amountCents: 123456,
      currency: 'EUR',
      state: 'ignored',
      fetchedAt: new Date().toISOString()
    })
    enablebanking.getTransactions.mockResolvedValue({ transactions: [credit()] })

    const { stored } = await syncBankTransactions()

    expect(stored).toBe(0)
    const [row] = await db.select().from(bankTransactions).all()
    expect(row).toMatchObject({ state: 'ignored' })
  })

  it('rejects when there is no authorized connection', async () => {
    await expect(syncBankTransactions())
      .rejects.toMatchObject({ statusCode: 409, message: 'Connect the bank before fetching transactions' })
  })

  it('rejects when the consent has expired', async () => {
    await seedConnection({ accessValidUntil: '2026-01-01T00:00:00.000Z' })

    await expect(syncBankTransactions())
      .rejects.toMatchObject({ statusCode: 409, message: 'Bank consent has expired; connect the bank again' })
  })

  it('rejects when no account has a usable id', async () => {
    await seedConnection({ accounts: [{ uid: null, iban: null, name: null, currency: 'EUR' }] })

    await expect(syncBankTransactions())
      .rejects.toMatchObject({ statusCode: 409, message: 'The bank connection has no usable account id' })
  })

  it('records the sync time on the connection', async () => {
    await seedConnection()
    enablebanking.getTransactions.mockResolvedValue({ transactions: [] })

    await syncBankTransactions()

    const [row] = await db.select().from(bankConnections).all()
    expect(row!.lastSyncedAt).toEqual(expect.any(String))
  })
})
