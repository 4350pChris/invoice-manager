import { and, eq, isNull } from 'drizzle-orm'
import { db } from '@nuxthub/db'
import { clientSchema } from '#shared/schemas/clients'
import { expenseRecordSchema } from '#shared/schemas/expenses'
import type { ApprovalPayload } from '#shared/schemas/imports'
import { business } from '#server/db/schema/business'
import { clients } from '#server/db/schema/clients'
import { documents } from '#server/db/schema/documents'
import { expenses } from '#server/db/schema/expenses'
import { invoiceCounters, invoices } from '#server/db/schema/invoices'
import { getInvoice } from '#server/modules/invoices/queries'

export interface ImportFile {
  filename: string
  data: Buffer
}

export interface ImportApprovalResult {
  kind: ApprovalPayload['kind']
  invoiceId: number | null
  expenseId: number | null
}

async function assertNotDuplicate(payload: ApprovalPayload) {
  if (payload.kind !== 'junico-fee') {
    const existing = await db.select({ id: invoices.id }).from(invoices)
      .where(eq(invoices.number, payload.invoiceNumber)).get()
    if (existing) {
      throw createError({ statusCode: 409, message: `Invoice ${payload.invoiceNumber} already exists` })
    }
  } else {
    const existing = await db.select({ id: expenses.id }).from(expenses)
      .where(eq(expenses.invoiceNumber, payload.invoiceNumber)).get()
    if (existing) {
      throw createError({ statusCode: 409, message: `Expense ${payload.invoiceNumber} already exists` })
    }
  }
}

function approveFeeImport(file: ImportFile, payload: Extract<ApprovalPayload, { kind: 'junico-fee' }>) {
  return db.transaction(async (tx) => {
    const relatedInvoice = payload.relatedInvoiceNumber
      ? await tx.select().from(invoices).where(eq(invoices.number, payload.relatedInvoiceNumber)).get()
      : undefined

    const document = await tx.insert(documents).values({
      filename: file.filename,
      data: file.data
    }).returning().get()

    const expense = await tx.insert(expenses).values({
      documentId: document.id,
      invoiceNumber: payload.invoiceNumber,
      relatedInvoiceId: relatedInvoice?.id ?? null,
      relatedInvoiceNumber: payload.relatedInvoiceNumber,
      issueDate: payload.issueDate,
      year: payload.billingPeriod.year,
      month: payload.billingPeriod.month,
      feeBaseCents: payload.feeBaseCents,
      feePercent: payload.feePercent,
      netAmountCents: payload.netAmountCents,
      vatAmountCents: payload.vatAmountCents,
      grossAmountCents: payload.grossAmountCents
    }).returning().get()

    return expense.id
  })
}

function approveIncomeImport(
  businessDetails: typeof business.$inferSelect,
  file: ImportFile,
  payload: Extract<ApprovalPayload, { kind: 'direct' | 'junico-income' }>
) {
  return db.transaction(async (tx) => {
    const clientRow = await tx.select().from(clients).where(eq(clients.id, payload.clientId)).get()
    if (!clientRow) {
      throw createError({ statusCode: 404, message: 'Client not found' })
    }
    const client = clientSchema.parse(clientRow)

    const document = await tx.insert(documents).values({
      filename: file.filename,
      data: file.data
    }).returning().get()

    const invoice = await tx.insert(invoices).values({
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
      year: payload.billingPeriod.year,
      month: payload.billingPeriod.month,
      status: 'paid',
      number: payload.invoiceNumber,
      issueDate: payload.issueDate,
      paymentDueDate: payload.kind === 'junico-income' ? payload.paymentDueDate : null,
      paymentDate: null
    }).returning().get()

    if (payload.kind === 'direct') {
      const issueYear = Number(payload.issueDate.slice(0, 4))
      const sequence = Number(payload.invoiceNumber.split('/')[0])
      const counter = await tx.select().from(invoiceCounters).where(eq(invoiceCounters.year, issueYear)).get()
      if (!counter) {
        await tx.insert(invoiceCounters).values({ year: issueYear, lastSequence: sequence })
      } else if (sequence > counter.lastSequence) {
        await tx.update(invoiceCounters).set({ lastSequence: sequence }).where(eq(invoiceCounters.year, issueYear))
      }
    }

    await tx.update(expenses)
      .set({ relatedInvoiceId: invoice.id })
      .where(and(eq(expenses.relatedInvoiceNumber, payload.invoiceNumber), isNull(expenses.relatedInvoiceId)))

    return invoice.id
  })
}

export async function approveImport(file: ImportFile, payload: ApprovalPayload): Promise<ImportApprovalResult> {
  await assertNotDuplicate(payload)

  const businessDetails = await db.select().from(business).get()
  if (!businessDetails) {
    throw createError({ statusCode: 409, message: 'Business settings are not configured' })
  }

  if (payload.kind === 'junico-fee') {
    return { kind: payload.kind, invoiceId: null, expenseId: await approveFeeImport(file, payload) }
  }
  return { kind: payload.kind, invoiceId: await approveIncomeImport(businessDetails, file, payload), expenseId: null }
}

export async function getApprovalResult(result: ImportApprovalResult) {
  if (result.expenseId !== null) {
    const row = await db.select().from(expenses).where(eq(expenses.id, result.expenseId)).get()
    if (!row) {
      throw createError({ statusCode: 404, message: 'Expense not found' })
    }
    return {
      kind: result.kind,
      invoice: null,
      expense: expenseRecordSchema.parse({
        ...row,
        billingPeriod: { year: row.year, month: row.month }
      })
    }
  }

  const invoice = result.invoiceId === null ? null : await getInvoice(result.invoiceId)
  if (!invoice) {
    throw createError({ statusCode: 404, message: 'Invoice not found' })
  }
  return { kind: result.kind, invoice, expense: null }
}
