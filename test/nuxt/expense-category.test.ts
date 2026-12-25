import { eq } from 'drizzle-orm'
import { describe, expect, it } from 'vitest'
import { db } from '@nuxthub/db'
import { expenses } from '../../server/db/schema/expenses'
import { createExpense } from '../../server/modules/expenses/create'
import { updateExpenseCategory } from '../../server/modules/expenses/update'

describe('updateExpenseCategory', () => {
  it('updates the category of an existing expense', async () => {
    const created = await createExpense({
      issueDate: '2026-03-10',
      category: 'other',
      netAmountCents: 1000,
      vatAmountCents: 190
    })
    const updated = await updateExpenseCategory(created.id, 'software')
    expect(updated.category).toBe('software')

    const row = await db.select().from(expenses).where(eq(expenses.id, created.id)).get()
    expect(row?.category).toBe('software')
  })

  it('rejects an unknown expense', async () => {
    await expect(updateExpenseCategory(999999, 'software'))
      .rejects.toMatchObject({ statusCode: 404 })
  })
})
