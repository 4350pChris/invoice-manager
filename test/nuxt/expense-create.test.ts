import { describe, expect, it } from 'vitest'
import { createExpense } from '../../server/modules/expenses/create'

describe('createExpense', () => {
  it('creates a manual expense with derived period and gross amount', async () => {
    const expense = await createExpense({
      issueDate: '2026-04-15',
      category: 'software',
      netAmountCents: 10000,
      vatAmountCents: 1900
    })

    expect(expense).toMatchObject({
      id: expect.any(Number),
      documentId: null,
      relatedInvoiceId: null,
      relatedInvoiceNumber: null,
      invoiceNumber: expect.stringMatching(/^M-/),
      issueDate: '2026-04-15',
      year: 2026,
      month: 4,
      category: 'software',
      feeBaseCents: 0,
      feePercent: 0,
      netAmountCents: 10000,
      vatAmountCents: 1900,
      grossAmountCents: 11900
    })
  })

  it('keeps a user-supplied invoice number', async () => {
    const expense = await createExpense({
      invoiceNumber: 'SUP-123',
      issueDate: '2026-05-01',
      category: 'office',
      netAmountCents: 500,
      vatAmountCents: 95
    })

    expect(expense.invoiceNumber).toBe('SUP-123')
  })

  it('rejects duplicate invoice numbers', async () => {
    await expect(createExpense({
      invoiceNumber: 'SUP-123',
      issueDate: '2026-05-02',
      category: 'office',
      netAmountCents: 100,
      vatAmountCents: 0
    })).rejects.toMatchObject({ statusCode: 409 })
  })
})
