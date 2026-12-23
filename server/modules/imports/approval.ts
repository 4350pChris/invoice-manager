import { and, eq, isNull } from 'drizzle-orm'
import { db } from '@nuxthub/db'
import { clientSchema } from '#shared/schemas/clients'
import { expenseRecordSchema, type ExpenseRecord } from '#shared/schemas/expenses'
import type { ApprovalPayload } from '#shared/schemas/imports'
import type { InvoiceRecord } from '#shared/schemas/invoices'
import { business } from '#server/db/schema/business'
import { clients } from '#server/db/schema/clients'
import { expenses } from '#server/db/schema/expenses'
import { invoices } from '#server/db/schema/invoices'
import { storeDocument } from '#server/modules/documents'
import { raiseInvoiceCounterForDirectInvoice } from '#server/modules/invoices/numbering'
import { getInvoice } from '#server/modules/invoices/queries'

export interface ImportFile {
  filename: string
  data: Buffer
}

export interface ImportApprovalResult {
  kind: ApprovalPayload['kind']
  invoice: InvoiceRecord | null
  expense: ExpenseRecord | null
}

function approveFeeImport(file: ImportFile, payload: Extract<ApprovalPayload, { kind: 'junico-fee' }>) {
  return db.transaction(async (tx) => {
    const existing = await tx.select({ id: expenses.id }).from(expenses)
      .where(eq(expenses.invoiceNumber, payload.invoiceNumber)).get()
    if (existing) {
      throw createError({ statusCode: 409, message: `Expense ${payload.invoiceNumber} already exists` })
    }

    const relatedInvoice = payload.relatedInvoiceNumber
      ? await tx.select().from(invoices).where(eq(invoices.number, payload.relatedInvoiceNumber)).get()
      : undefined

    const document = await storeDocument(tx, file.filename, file.data)

    const expense = await tx.insert(expenses).values({
      documentId: document.id,
      invoiceNumber: payload.invoiceNumber,
      relatedInvoiceId: relatedInvoice?.id ?? null,
      relatedInvoiceNumber: payload.relatedInvoiceNumber,
      issueDate: payload.issueDate,
      year: payload.year,
      month: payload.month,
      feeBaseCents: payload.feeBaseCents,
      feePercent: payload.feePercent,
      netAmountCents: payload.netAmountCents,
      vatAmountCents: payload.vatAmountCents,
      grossAmountCents: payload.grossAmountCents
    }).returning().get()

    return expenseRecordSchema.parse(expense)
  })
}

function approveIncomeImport(
  businessDetails: typeof business.$inferSelect,
  file: ImportFile,
  payload: Extract<ApprovalPayload, { kind: 'direct' | 'junico-income' }>
): Promise<InvoiceRecord> {
  return db.transaction(async (tx) => {
    const existing = await tx.select({ id: invoices.id }).from(invoices)
      .where(eq(invoices.number, payload.invoiceNumber)).get()
    if (existing) {
      throw createError({ statusCode: 409, message: `Invoice ${payload.invoiceNumber} already exists` })
    }

    const clientRow = await tx.select().from(clients).where(eq(clients.id, payload.clientId)).get()
    if (!clientRow) {
      throw createError({ statusCode: 404, message: 'Client not found' })
    }
    const client = clientSchema.parse(clientRow)

    const document = await storeDocument(tx, file.filename, file.data)

    const { id } = await tx.insert(invoices).values({
      source: payload.kind === 'direct' ? 'direct' : 'junico',
      clientId: clientRow.id,
      documentId: document.id,
      business: businessDetails,
      client,
      currency: 'EUR',
      hourlyRateCents: null,
      vatRateBasisPoints: payload.vatRateBasisPoints ?? 0,
      taxTreatmentText: payload.kind === 'junico-income' ? payload.taxTreatmentText : null,
      netAmountCents: payload.netAmountCents,
      vatAmountCents: payload.vatAmountCents,
      grossAmountCents: payload.grossAmountCents,
      year: payload.year,
      month: payload.month,
      status: 'paid',
      number: payload.invoiceNumber,
      issueDate: payload.issueDate,
      paymentDueDate: payload.kind === 'junico-income' ? payload.paymentDueDate : null,
      paymentDate: null
    }).returning({ id: invoices.id }).get()

    if (payload.kind === 'direct') {
      await raiseInvoiceCounterForDirectInvoice(payload.invoiceNumber, payload.issueDate, tx)
    }

    await tx.update(expenses)
      .set({ relatedInvoiceId: id })
      .where(and(eq(expenses.relatedInvoiceNumber, payload.invoiceNumber), isNull(expenses.relatedInvoiceId)))

    const invoice = await getInvoice(id, tx)
    if (!invoice) {
      throw new Error('Invoice could not be retrieved')
    }
    return invoice
  })
}

export async function approveImport(file: ImportFile, payload: ApprovalPayload): Promise<ImportApprovalResult> {
  if (payload.kind === 'junico-fee') {
    const expense = await approveFeeImport(file, payload)
    return { kind: payload.kind, invoice: null, expense }
  }

  const businessDetails = await db.select().from(business).get()
  if (!businessDetails) {
    throw createError({ statusCode: 409, message: 'Business settings are not configured' })
  }

  const invoice = await approveIncomeImport(businessDetails, file, payload)
  return { kind: payload.kind, invoice, expense: null }
}
