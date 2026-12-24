import { randomUUID } from 'node:crypto'
import { eq } from 'drizzle-orm'
import { db } from '@nuxthub/db'
import { bankConnections } from '#server/db/schema/bank'
import { createSession, deleteSession, startAuthorization } from '#server/integrations/enablebanking/client'
import type { AspspData } from '#server/integrations/enablebanking/schemas'

// The app consents to 180 days of account access, the maximum Enable Banking
// grants by default. After that the user reconnects.
const CONSENT_VALID_DAYS = 180

// Identifies this application to the bank; not a real payment services user.
const PSU_ID = 'invoice-manager'

export async function getBankConnection() {
  return (await db.select().from(bankConnections).limit(1).get()) ?? null
}

export async function startBankConnection(aspsp: Pick<AspspData, 'name' | 'country'>, origin: string) {
  // Single-user app: one connection at a time, so a new start replaces the
  // old one, revoking the previous bank session when one exists.
  await disconnectBankConnection()

  const state = randomUUID()
  const validUntil = new Date(Date.now() + CONSENT_VALID_DAYS * 24 * 60 * 60 * 1000).toISOString()

  // Ask Enable Banking before touching the database; a failed call leaves no row.
  const authorization = await startAuthorization({
    aspsp,
    state,
    redirectUrl: `${origin}/eb/callback`,
    validUntil,
    psuId: PSU_ID
  })

  const now = new Date().toISOString()
  await db.insert(bankConnections).values({
    aspspName: aspsp.name,
    aspspCountry: aspsp.country,
    state,
    status: 'pending',
    createdAt: now
  })

  return { url: authorization.url }
}

export async function completeBankConnection(state: string, code: string) {
  const connection = await db.select().from(bankConnections).where(eq(bankConnections.state, state)).get()
  if (!connection || connection.status !== 'pending') {
    throw createError({ statusCode: 400, message: 'Unknown connection state' })
  }

  const session = await createSession(code)
  const accounts = session.accounts.map(account => ({
    uid: account.uid ?? null,
    iban: account.account_id?.iban ?? null,
    name: account.name ?? null,
    currency: account.currency
  }))

  const updated = await db.update(bankConnections)
    .set({
      status: 'authorized',
      sessionId: session.session_id,
      accounts,
      accessValidUntil: session.access?.valid_until ?? null,
      lastError: null
    })
    .where(eq(bankConnections.id, connection.id))
    .returning()
    .get()

  return updated
}

// Record why a consent attempt failed, for display on the settings page.
export async function failBankConnection(state: string, message: string) {
  await db.update(bankConnections)
    .set({ status: 'failed', lastError: message })
    .where(eq(bankConnections.state, state))
}

export async function disconnectBankConnection() {
  const connection = await getBankConnection()
  if (!connection) {
    return
  }

  // Revoke the bank consent when possible, but do not block removal on it.
  if (connection.sessionId) {
    try {
      await deleteSession(connection.sessionId)
    } catch {
      // The consent expires on its own; removal must not fail for it.
    }
  }

  await db.delete(bankConnections).where(eq(bankConnections.id, connection.id))
}
