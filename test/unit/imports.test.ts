import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { describe, expect, it } from 'vitest'
import { detectImportKind, extractDocument } from '../../server/modules/imports/parsers'
import { extractPdfText } from '../../server/modules/imports/pdf'

function example(name: string): Buffer {
  const url = new URL(`../../examples/${name}`, import.meta.url)
  return readFileSync(fileURLToPath(url))
}

const directPdf = () => example('direct-october.pdf')
const taxedPdf = () => example('Junico Rechnung JU-2600000001_With_VAT.pdf')
const exemptPdf = () => example('Junico Rechnung JU-2600000002.pdf')
const feePdf = () => example('Junico Rechnung 2711000001_JU-2600000002_Community_Fees.pdf')

describe('import document detection', () => {
  it('detects the document kind of each example', async () => {
    expect(detectImportKind(await extractPdfText(directPdf()))).toBe('direct')
    expect(detectImportKind(await extractPdfText(taxedPdf()))).toBe('junico-income')
    expect(detectImportKind(await extractPdfText(exemptPdf()))).toBe('junico-income')
    expect(detectImportKind(await extractPdfText(feePdf()))).toBe('junico-fee')
  })
})

describe('direct invoice parser', () => {
  it('extracts the October reference invoice', async () => {
    const extracted = await extractDocument(directPdf())
    expect(extracted).toMatchObject({
      kind: 'direct',
      invoiceNumber: '10/2026',
      issueDate: '2026-11-03',
      billingPeriod: { year: 2026, month: 10 },
      clientName: 'Beispiel GmbH',
      netAmountCents: 250694,
      vatAmountCents: 47632,
      grossAmountCents: 298326,
      vatRateBasisPoints: 1900,
      paymentPeriodDays: 30
    })
    expect(extracted.clientAddress).toContain('Musterstraße 1')
  })
})

describe('Junico income parser', () => {
  it('extracts the taxed example with decimal hours', async () => {
    const extracted = await extractDocument(taxedPdf())
    expect(extracted).toMatchObject({
      kind: 'junico-income',
      invoiceNumber: 'JU-2600000001',
      issueDate: '2026-12-01',
      billingPeriod: { year: 2026, month: 11 },
      clientName: 'Musterfirma Solutions GmbH',
      clientVatId: 'DE123456789',
      netAmountCents: 69000,
      vatAmountCents: 13110,
      grossAmountCents: 82110,
      vatRateBasisPoints: 1900,
      paymentPeriodDays: 30,
      paymentDueDate: '2026-12-31',
      lineItem: {
        description: 'Musterprojekt',
        hours: 11.5,
        rateCents: 6000,
        amountCents: 69000
      }
    })
  })

  it('extracts the exempt example with its tax treatment', async () => {
    const extracted = await extractDocument(exemptPdf())
    expect(extracted).toMatchObject({
      kind: 'junico-income',
      invoiceNumber: 'JU-2600000002',
      clientName: 'Muster-Tech GmbH',
      netAmountCents: 56000,
      vatAmountCents: 0,
      grossAmountCents: 56000,
      vatRateBasisPoints: null,
      paymentDueDate: '2026-12-15',
      lineItem: {
        description: 'Workshops',
        hours: 14,
        rateCents: 4000,
        amountCents: 56000
      }
    })
    expect(extracted.taxTreatmentText).toContain('§ 4 Nr. 21 UStG')
  })
})

describe('Junico fee parser', () => {
  it('extracts the fee with its linked income invoice', async () => {
    const extracted = await extractDocument(feePdf())
    expect(extracted).toMatchObject({
      kind: 'junico-fee',
      invoiceNumber: '2711000001',
      relatedInvoiceNumber: 'JU-2600000002',
      issueDate: '2026-12-01',
      billingPeriod: { year: 2026, month: 11 },
      feeBaseCents: 56000,
      feePercent: 10,
      netAmountCents: 5600,
      vatAmountCents: 1064,
      grossAmountCents: 6664,
      expectedPayoutCents: 43169
    })
  })
})
