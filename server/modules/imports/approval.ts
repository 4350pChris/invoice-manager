import { and, eq, isNull } from 'drizzle-orm'
import { createHash } from 'node:crypto'
import { db } from '@nuxthub/db'
import { clientSchema } from '#shared/schemas/clients'
import { expenseRecordSchema, type ExpenseRecord } from '#shared/schemas/expenses'
import type { ApprovalPayload } from '#shared/schemas/imports'
import type { InvoiceRecord } from '#shared/schemas/invoices'
import { business } from '#server/db/schema/business'
import { clients } from '#server/db/schema/clients'
import { expenses } from '#server/db/schema/expenses'
import { invoiceRows, invoices } from '#server/db/schema/invoices'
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

// invoice_rows.projectId is free text in the import path, but the API
// schema validates rows with a UUID pattern. Derive a stable UUID from
// the project name so the same project always maps to the same id.
function projectIdFor(projectName: string): string {
  const digest = createHash('sha256').update(projectName).digest('hex')
  return [
    digest.slice(0, 8),
    digest.slice(8, 12),
    `4${digest.slice(13, 16)}`,
    `8${digest.slice(17, 20)}`,
    digest.slice(20, 32)
  ].join('-')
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

    // Billable hours feed the dashboard through invoice_rows; direct invoices
    // carry one row per project, junico at most one line item. Descriptions
    // stay visible on the approval screen only — invoice_rows has no column
    // for them.
    const draftRows: { project: string, hours: number, amountCents: number }[] = []
    if (payload.kind === 'direct') {
      for (const item of payload.lineItems) {
        if (item.hours !== null) {
          draftRows.push({ project: item.project, hours: item.hours, amountCents: item.amountCents })
        }
      }
    } else if (payload.lineItem && payload.lineItem.hours !== null) {
      draftRows.push({ project: payload.lineItem.description, hours: payload.lineItem.hours, amountCents: payload.lineItem.amountCents })
    }

    const rowsByProject = new Map<string, { durationHours: number, netAmountCents: number }>()
    for (const row of draftRows) {
      const existing = rowsByProject.get(row.project)
      if (existing) {
        existing.durationHours += row.hours
        existing.netAmountCents += row.amountCents
      } else {
        rowsByProject.set(row.project, { durationHours: row.hours, netAmountCents: row.amountCents })
      }
    }

    if (rowsByProject.size > 0) {
      await tx.insert(invoiceRows).values([...rowsByProject.entries()].map(([projectName, totals]) => ({
        invoiceId: id,
        projectId: projectIdFor(projectName),
        projectName,
        durationSeconds: Math.round(totals.durationHours * 3600),
        durationMinutes: Math.round(totals.durationHours * 60),
        netAmountCents: totals.netAmountCents
      })))
    }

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
