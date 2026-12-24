import { eq } from 'drizzle-orm'
import { beforeAll, describe, expect, it } from 'vitest'
import { db } from '@nuxthub/db'
import { invoices } from '../../server/db/schema/invoices'
import { finalizeInvoice } from '../../server/modules/invoices/finalization'
import { payInvoice } from '../../server/modules/invoices/payment'
import { createSolidtimeDraft } from './fixtures'
import { seedClient } from './database'

let clientAId: number

beforeAll(async () => {
  clientAId = await seedClient('Example Client A')
})

describe('payInvoice', () => {
  it('rejects unknown invoices', async () => {
    await expect(payInvoice(99999, '2024-11-15'))
      .rejects.toMatchObject({ statusCode: 404 })
  })

  it('rejects invoices that are not sent', async () => {
    const draft = await createSolidtimeDraft(clientAId)
    await finalizeInvoice(draft.id)

    await expect(payInvoice(draft.id, '2024-11-15'))
      .rejects.toMatchObject({ statusCode: 409, message: 'Only sent invoices can be marked as paid' })
  })

  it('marks a sent invoice as paid', async () => {
    const draft = await createSolidtimeDraft(clientAId)
    await finalizeInvoice(draft.id)
    await db.update(invoices).set({ status: 'sent' }).where(eq(invoices.id, draft.id))

    const paid = await payInvoice(draft.id, '2024-11-15')

    expect(paid).toMatchObject({ status: 'paid' })
    const row = (await db.select().from(invoices).where(eq(invoices.id, draft.id)).get())!
    expect(row).toMatchObject({ status: 'paid', paymentDate: '2024-11-15' })

    await expect(payInvoice(draft.id, '2024-11-20'))
      .rejects.toMatchObject({ statusCode: 409 })
  })
})
