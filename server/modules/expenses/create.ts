import { eq } from 'drizzle-orm'
import { db } from '@nuxthub/db'
import { expenseRecordSchema, type CreateExpense, type ExpenseRecord } from '#shared/schemas/expenses'
import { expenses } from '#server/db/schema/expenses'

// ponytail: Date.now() numbers are unique enough for a single user
const internalNumber = () => `M-${Date.now()}`

export async function createExpense(payload: CreateExpense): Promise<ExpenseRecord> {
  const invoiceNumber = payload.invoiceNumber ?? internalNumber()
  const existing = await db.select({ id: expenses.id }).from(expenses)
    .where(eq(expenses.invoiceNumber, invoiceNumber)).get()
  if (existing) {
    throw createError({ statusCode: 409, message: `Expense ${invoiceNumber} already exists` })
  }

  const expense = await db.insert(expenses).values({
    // Manual expenses have no document and no linked income; unlinked
    // expenses default to deductible input tax in the EÜR mapping.
    documentId: null,
    invoiceNumber,
    relatedInvoiceId: null,
    relatedInvoiceNumber: null,
    issueDate: payload.issueDate,
    year: Number(payload.issueDate.slice(0, 4)),
    month: Number(payload.issueDate.slice(5, 7)),
    category: payload.category,
    feeBaseCents: 0,
    feePercent: 0,
    netAmountCents: payload.netAmountCents,
    vatAmountCents: payload.vatAmountCents,
    grossAmountCents: payload.netAmountCents + payload.vatAmountCents
  }).returning().get()

  return expenseRecordSchema.parse(expense)
}
