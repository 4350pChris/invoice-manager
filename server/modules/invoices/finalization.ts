import { setTimeout } from 'node:timers/promises'
import { today } from '@internationalized/date'
import { db } from '@nuxthub/db'
import { and, eq, inArray, like, sql } from 'drizzle-orm'
import { invoiceCounters, invoices } from '#server/db/schema/invoices'
import { getInvoice } from './queries'

export async function finalizeInvoice(id: number) {
  for (let attempt = 0; ; attempt++) {
    try {
      return await finalizeDraft(id)
    } catch (error) {
      if (attempt === 2 || !(error instanceof Error && 'code' in error && error.code === 'SQLITE_BUSY')) {
        throw error
      }
      await setTimeout(50)
    }
  }
}

async function finalizeDraft(id: number) {
  return db.transaction(async (tx) => {
    const invoice = await getInvoice(id, tx)
    if (!invoice) {
      throw createError({ statusCode: 404, message: 'Invoice not found' })
    }
    if (invoice.status !== 'draft') {
      throw createError({ statusCode: 409, message: 'Only drafts can be finalized' })
    }

    const issueDate = today('Europe/Berlin')
    const { year } = issueDate

    const nextSequence = tx.select({
      nextSequence: sql<number>`coalesce(max(cast(${invoices.number} as integer)), 0) + 1`
    }).from(invoices).where(and(
      inArray(invoices.source, ['solidtime', 'direct']),
      like(invoices.number, `%/${year}`)
    ))

    const { lastSequence } = await tx.insert(invoiceCounters).values({ year, lastSequence: sql`(${nextSequence})` })
      .onConflictDoUpdate({
        target: invoiceCounters.year,
        set: { lastSequence: sql`max(${invoiceCounters.lastSequence} + 1, excluded.lastSequence)` }
      }).returning().get()

    const details = {
      number: `${lastSequence}/${year}`,
      issueDate: issueDate.toString(),
      paymentDueDate: issueDate.add({ days: invoice.business.paymentTermDays }).toString(),
      status: 'finalized' as const
    }

    await tx.update(invoices).set(details).where(eq(invoices.id, id))
    return { ...invoice, ...details }
  })
}
