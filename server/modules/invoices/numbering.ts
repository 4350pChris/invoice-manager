import { db } from '@nuxthub/db'
import { and, eq, inArray, like, sql } from 'drizzle-orm'
import { invoiceCounters, invoices } from '#server/db/schema/invoices'

async function getHighestIssuedSequence(year: number, database: Pick<typeof db, 'select'>) {
  const issued = await database.select({
    lastSequence: sql<number>`coalesce(max(cast(${invoices.number} as integer)), 0)`
  }).from(invoices).where(and(
    inArray(invoices.source, ['solidtime', 'direct']),
    like(invoices.number, `%/${year}`)
  )).get()
  return issued?.lastSequence ?? 0
}

export async function getNextInvoiceSequence(year: number, database: Pick<typeof db, 'select'> = db) {
  const highestIssued = await getHighestIssuedSequence(year, database)
  const counter = await database.select().from(invoiceCounters).where(eq(invoiceCounters.year, year)).get()

  return Math.max(highestIssued, counter?.lastSequence ?? 0) + 1
}

export function setNextInvoiceSequence(year: number, nextSequence: number) {
  return db.transaction(async (tx) => {
    if (nextSequence <= await getHighestIssuedSequence(year, tx)) {
      throw createError({ statusCode: 409, message: 'Invoice sequence must exceed the highest issued number' })
    }

    const lastSequence = nextSequence - 1
    await tx.insert(invoiceCounters).values({ year, lastSequence })
      .onConflictDoUpdate({ target: invoiceCounters.year, set: { lastSequence } })
    return { year, nextSequence }
  })
}
