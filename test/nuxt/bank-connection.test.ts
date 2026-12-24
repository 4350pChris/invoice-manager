import { beforeEach, describe, expect, it, vi } from 'vitest'
import { db } from '@nuxthub/db'
import { bankConnections } from '../../server/db/schema/bank'
import {
  completeBankConnection,
  disconnectBankConnection,
  failBankConnection,
  startBankConnection
} from '../../server/modules/banking/connection'

const enablebanking = vi.hoisted(() => ({
  createSession: vi.fn(),
  deleteSession: vi.fn(),
  startAuthorization: vi.fn()
}))
vi.mock('#server/integrations/enablebanking/client', () => ({
  createSession: enablebanking.createSession,
  deleteSession: enablebanking.deleteSession,
  startAuthorization: enablebanking.startAuthorization
}))

async function allConnections() {
  return db.select().from(bankConnections).all()
}

async function seedConnection(values: Partial<typeof bankConnections.$inferInsert>) {
  const [row] = await db.insert(bankConnections).values({
    aspspName: 'Trade Republic',
    aspspCountry: 'DE',
    state: 'state-1',
    status: 'pending',
    createdAt: new Date().toISOString(),
    ...values
  }).returning().all()
  return row!
}

beforeEach(async () => {
  await db.delete(bankConnections)
  vi.clearAllMocks()
})

describe('startBankConnection', () => {
  it('asks Enable Banking and stores a pending connection', async () => {
    enablebanking.startAuthorization.mockResolvedValue({ url: 'https://bank.example/consent' })

    const { url } = await startBankConnection({ name: 'Trade Republic', country: 'DE' }, 'https://invoices.example')

    expect(url).toBe('https://bank.example/consent')
    const input = enablebanking.startAuthorization.mock.calls[0]![0]
    expect(input).toMatchObject({
      aspsp: { name: 'Trade Republic', country: 'DE' },
      redirectUrl: 'https://invoices.example/eb/callback',
      psuId: 'invoice-manager'
    })
    // Consent is requested for roughly the 90-day Trade Republic maximum.
    expect(new Date(input.validUntil).getTime()).toBeGreaterThan(Date.now() + 89 * 24 * 60 * 60 * 1000)

    const [row] = await allConnections()
    expect(row).toMatchObject({ aspspName: 'Trade Republic', aspspCountry: 'DE', status: 'pending' })
    expect(row!.state).toMatch(/^[0-9a-f-]{36}$/)
  })

  it('revokes the previous session and replaces an existing connection', async () => {
    await seedConnection({ status: 'authorized', sessionId: 'sess-old' })
    enablebanking.deleteSession.mockResolvedValue({ id: 'sess-old' })
    enablebanking.startAuthorization.mockResolvedValue({ url: 'https://bank.example/consent' })

    await startBankConnection({ name: 'Trade Republic', country: 'DE' }, 'https://invoices.example')

    expect(enablebanking.deleteSession).toHaveBeenCalledWith('sess-old')
    const rows = await allConnections()
    expect(rows).toHaveLength(1)
    expect(rows[0]).toMatchObject({ status: 'pending' })
  })
})

describe('completeBankConnection', () => {
  it('exchanges the code and stores the session and accounts', async () => {
    await seedConnection({ state: 'state-1' })
    enablebanking.createSession.mockResolvedValue({
      session_id: 'sess-1',
      accounts: [
        { uid: 'acc-1', account_id: { iban: 'DE00 0000 0000 0000 0000 00' }, name: 'Main account', currency: 'EUR' },
        { account_id: {}, currency: 'EUR' }
      ],
      access: { valid_until: '2026-06-22T00:00:00.000Z' }
    })

    const updated = await completeBankConnection('state-1', 'the-code')

    expect(enablebanking.createSession).toHaveBeenCalledWith('the-code')
    expect(updated).toMatchObject({ status: 'authorized', sessionId: 'sess-1', accessValidUntil: '2026-06-22T00:00:00.000Z' })
    expect(updated.accounts).toEqual([
      { uid: 'acc-1', iban: 'DE00 0000 0000 0000 0000 00', name: 'Main account', currency: 'EUR' },
      { uid: null, iban: null, name: null, currency: 'EUR' }
    ])
  })

  it('rejects an unknown state', async () => {
    await expect(completeBankConnection('unknown-state', 'the-code'))
      .rejects.toMatchObject({ statusCode: 400 })
  })
})

describe('disconnectBankConnection', () => {
  it('revokes the session and deletes the connection', async () => {
    await seedConnection({ status: 'authorized', sessionId: 'sess-1' })
    enablebanking.deleteSession.mockResolvedValue({ id: 'sess-1' })

    await disconnectBankConnection()

    expect(enablebanking.deleteSession).toHaveBeenCalledWith('sess-1')
    expect(await allConnections()).toHaveLength(0)
  })

  it('deletes the connection even when revoking fails', async () => {
    await seedConnection({ status: 'authorized', sessionId: 'sess-1' })
    enablebanking.deleteSession.mockRejectedValue(new Error('bank unreachable'))

    await disconnectBankConnection()

    expect(await allConnections()).toHaveLength(0)
  })
})

describe('failBankConnection', () => {
  it('records the error on the pending connection', async () => {
    await seedConnection({ state: 'state-1' })

    await failBankConnection('state-1', 'Denied data sharing consent')

    const [row] = await allConnections()
    expect(row).toMatchObject({ status: 'failed', lastError: 'Denied data sharing consent' })
  })
})
