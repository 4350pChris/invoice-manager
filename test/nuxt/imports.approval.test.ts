import { eq } from 'drizzle-orm'
import { beforeAll, describe, expect, it } from 'vitest'
import { db } from '@nuxthub/db'
import { invoiceCounters, invoiceRows, invoices } from '../../server/db/schema/invoices'
import { expenses } from '../../server/db/schema/expenses'
import { approveImport } from '../../server/modules/imports/approval'
import type { ImportFile } from '../../server/modules/imports/approval'
import type { ApprovalPayload } from '#shared/schemas/imports'
import { exampleAddressText, seedClient } from './database'

const importFile: ImportFile = {
  filename: 'import.pdf',
  data: Buffer.from('%PDF-imported test document')
}

type DirectApproval = Extract<ApprovalPayload, { kind: 'direct' }>
type JunicoIncomeApproval = Extract<ApprovalPayload, { kind: 'junico-income' }>
type FeeApproval = Extract<ApprovalPayload, { kind: 'junico-fee' }>

function directPayload(invoiceNumber: string, clientId: number): DirectApproval {
  return {
    kind: 'direct',
    lineItems: [{
      project: 'Backend',
      description: 'Projektthemen',
      hours: 13 + 40 / 60,
      rateCents: 4000,
      amountCents: 54667
    }],
    invoiceNumber,
    issueDate: '2024-11-03',
    year: 2024,
    month: 10,
    clientName: 'Example Client A',
    clientAddress: exampleAddressText,
    vatRateBasisPoints: 1900,
    netAmountCents: 100000,
    vatAmountCents: 19000,
    grossAmountCents: 119000,
    paymentPeriodDays: 30,
    clientId
  }
}

function junicoIncomePayload(invoiceNumber: string, clientId: number): JunicoIncomeApproval {
  return {
    kind: 'junico-income',
    invoiceNumber,
    issueDate: '2024-12-01',
    year: 2024,
    month: 11,
    clientName: 'Example Client B',
    clientAddress: exampleAddressText,
    clientVatId: 'DE000000000',
    vatRateBasisPoints: 1900,
    netAmountCents: 69000,
    vatAmountCents: 13110,
    grossAmountCents: 82110,
    taxTreatmentText: null,
    paymentPeriodDays: 30,
    paymentDueDate: '2024-12-31',
    lineItem: null,
    clientId
  }
}

function exemptIncomePayload(invoiceNumber: string, clientId: number): JunicoIncomeApproval {
  return {
    ...junicoIncomePayload(invoiceNumber, clientId),
    vatRateBasisPoints: null,
    netAmountCents: 56000,
    vatAmountCents: 0,
    grossAmountCents: 56000,
    taxTreatmentText: 'Steuerfreie Unterrichtsleistung gemäß § 4 Nr. 21 UStG.'
  }
}

function feePayload(invoiceNumber: string, relatedInvoiceNumber: string): FeeApproval {
  return {
    kind: 'junico-fee',
    invoiceNumber,
    relatedInvoiceNumber,
    issueDate: '2024-12-01',
    year: 2024,
    month: 11,
    feeBaseCents: 56000,
    feePercent: 10,
    netAmountCents: 5600,
    vatAmountCents: 1064,
    grossAmountCents: 6664
  }
}

async function invoiceByNumber(number: string) {
  const row = await db.select().from(invoices).where(eq(invoices.number, number)).get()
  expect(row).toBeDefined()
  return row as typeof invoices.$inferSelect
}

async function expenseByNumber(invoiceNumber: string) {
  const row = await db.select().from(expenses).where(eq(expenses.invoiceNumber, invoiceNumber)).get()
  expect(row).toBeDefined()
  return row as typeof expenses.$inferSelect
}

let clientAId: number
let clientBId: number

beforeAll(async () => {
  clientAId = await seedClient('Example Client A')
  clientBId = await seedClient('Example Client B')
})

describe('approveImport with income documents', () => {
  it('creates a direct invoice as paid without a payment date', async () => {
    const result = await approveImport(importFile, directPayload('1/2024', clientAId))

    expect(result.kind).toBe('direct')
    expect(result.invoice).not.toBeNull()
    expect(result.expense).toBeNull()
    const invoice = await invoiceByNumber('1/2024')
    expect(invoice).toMatchObject({
      source: 'direct',
      status: 'paid',
      paymentDate: null,
      paymentDueDate: null,
      vatRateBasisPoints: 1900,
      documentId: expect.any(Number)
    })

    const counter = await db.select().from(invoiceCounters).where(eq(invoiceCounters.year, 2024)).get()
    expect(counter?.lastSequence).toBe(1)
  })

  it('raises the yearly counter for higher imported sequences only', async () => {
    await approveImport(importFile, { ...directPayload('3/2024', clientAId), issueDate: '2024-11-10' })
    let counter = await db.select().from(invoiceCounters).where(eq(invoiceCounters.year, 2024)).get()
    expect(counter?.lastSequence).toBe(3)

    await approveImport(importFile, directPayload('2/2024', clientAId))
    counter = await db.select().from(invoiceCounters).where(eq(invoiceCounters.year, 2024)).get()
    expect(counter?.lastSequence).toBe(3)
  })

  it('rejects duplicate invoice numbers', async () => {
    await expect(approveImport(importFile, directPayload('3/2024', clientAId)))
      .rejects.toMatchObject({ statusCode: 409 })
  })

  it('stores direct line items as billable rows', async () => {
    await approveImport(importFile, directPayload('4/2024', clientAId))

    const invoice = await invoiceByNumber('4/2024')
    const rows = await db.select().from(invoiceRows).where(eq(invoiceRows.invoiceId, invoice.id))
    expect(rows).toMatchObject([{
      projectName: 'Backend',
      durationSeconds: 49200,
      durationMinutes: 820,
      netAmountCents: 54667
    }])
  })

  it('stores a junico line item as a billable row', async () => {
    await approveImport(importFile, {
      ...junicoIncomePayload('JU-4000', clientBId),
      lineItem: { description: 'Backend', hours: 5, rateCents: 5000, amountCents: 25000 }
    })

    const invoice = await invoiceByNumber('JU-4000')
    const rows = await db.select().from(invoiceRows).where(eq(invoiceRows.invoiceId, invoice.id))
    expect(rows).toMatchObject([{
      projectName: 'Backend',
      durationSeconds: 18000,
      durationMinutes: 300,
      netAmountCents: 25000
    }])
  })

  it('stores the tax treatment of exempt income invoices', async () => {
    const result = await approveImport(importFile, exemptIncomePayload('JU-3000', clientBId))
    const invoice = await invoiceByNumber('JU-3000')
    expect(invoice).toMatchObject({
      source: 'junico',
      status: 'paid',
      vatRateBasisPoints: 0,
      vatAmountCents: 0,
      taxTreatmentText: 'Steuerfreie Unterrichtsleistung gemäß § 4 Nr. 21 UStG.',
      documentId: expect.any(Number)
    })
    expect(result.invoice?.id).toBe(invoice.id)
  })
})

describe('approveImport with fee documents', () => {
  it('links a fee approved after its income invoice', async () => {
    const income = await approveImport(importFile, junicoIncomePayload('JU-1000', clientBId))
    await approveImport(importFile, feePayload('9001', 'JU-1000'))

    const expense = await expenseByNumber('9001')
    expect(expense.relatedInvoiceId).toBe(income.invoice?.id)
  })

  it('links a fee approved before its income invoice', async () => {
    await approveImport(importFile, feePayload('9002', 'JU-2000'))
    let expense = await expenseByNumber('9002')
    expect(expense.relatedInvoiceId).toBeNull()

    const income = await approveImport(importFile, junicoIncomePayload('JU-2000', clientBId))
    expense = await expenseByNumber('9002')
    expect(expense.relatedInvoiceId).toBe(income.invoice?.id)
  })

  it('rejects duplicate expense numbers', async () => {
    await expect(approveImport(importFile, feePayload('9001', 'JU-1000')))
      .rejects.toMatchObject({ statusCode: 409 })
  })
})
