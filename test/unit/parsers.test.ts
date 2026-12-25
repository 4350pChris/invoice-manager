import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { describe, expect, it } from 'vitest'
import { detectImportKind, extractDocument, parseAmountCents } from '../../server/modules/imports/parsers'
import { extractPdfText } from '../../server/modules/imports/pdf'

function fixture(name: string): Buffer {
  const url = new URL(`../fixtures/${name}`, import.meta.url)
  return readFileSync(fileURLToPath(url))
}

const directPdf = () => fixture('direct-october.pdf')
const zeroPaddedPdf = () => fixture('direct-september.pdf')
const splitVatPdf = () => fixture('direct-split-vat.pdf')
const unpaddedDatePdf = () => fixture('direct-unpadded-date.pdf')
const legacyPdf = () => fixture('direct-legacy.pdf')
const taxedPdf = () => fixture('junico-income-vat.pdf')
const exemptPdf = () => fixture('junico-income-exempt.pdf')
const feePdf = () => fixture('junico-fee.pdf')

describe('import document detection', () => {
  it('detects the document kind of each fixture', async () => {
    expect(detectImportKind(await extractPdfText(unpaddedDatePdf()))).toBe('direct')
    expect(detectImportKind(await extractPdfText(legacyPdf()))).toBe('direct')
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
      year: 2026,
      month: 10,
      clientName: 'Beispiel GmbH',
      netAmountCents: 274733,
      vatAmountCents: 52199,
      grossAmountCents: 326932,
      vatRateBasisPoints: 1900,
      paymentPeriodDays: 30
    })
    expect(extracted.clientAddress).toContain('Musterstraße 1')
  })

  it('normalizes the zero-padded sequence of the September invoice', async () => {
    const extracted = await extractDocument(zeroPaddedPdf())
    expect(extracted).toMatchObject({
      kind: 'direct',
      invoiceNumber: '9/2026',
      issueDate: '2026-10-08',
      year: 2026,
      month: 9,
      clientName: 'Beispiel GmbH',
      netAmountCents: 139968,
      vatAmountCents: 26594,
      grossAmountCents: 166562,
      vatRateBasisPoints: 1900,
      paymentPeriodDays: 30
    })
  })

  it('joins a VAT amount that sits on its own line', async () => {
    const extracted = await extractDocument(splitVatPdf())
    expect(extracted).toMatchObject({
      kind: 'direct',
      invoiceNumber: '12/2026',
      netAmountCents: 274733,
      vatRateBasisPoints: 1900,
      vatAmountCents: 52199,
      grossAmountCents: 326932
    })
  })

  it('parses an unpadded issue date', async () => {
    const extracted = await extractDocument(unpaddedDatePdf())
    expect(extracted).toMatchObject({
      kind: 'direct',
      invoiceNumber: '11/2025',
      issueDate: '2025-11-04',
      year: 2025,
      month: 10
    })
  })

  it('parses the legacy Kleinunternehmer template without VAT lines', async () => {
    const extracted = await extractDocument(legacyPdf())
    expect(extracted).toMatchObject({
      kind: 'direct',
      invoiceNumber: '4/2023',
      issueDate: '2023-05-02',
      year: 2023,
      month: 4,
      clientName: 'Beispiel GmbH',
      vatRateBasisPoints: 0,
      vatAmountCents: 0,
      netAmountCents: 334000,
      grossAmountCents: 334000,
      paymentPeriodDays: 30,
      lineItems: [
        {
          project: 'Gesetzesaktualisierungen',
          description: 'Updates',
          hours: 5 + 30 / 60,
          rateCents: 4000,
          amountCents: 22000
        },
        {
          project: 'Frontend',
          description: 'Umsetzung',
          hours: 2 + 50 / 60,
          rateCents: 4000,
          amountCents: 11333
        },
        {
          project: 'Backend',
          description: 'Analyse',
          hours: 18,
          rateCents: 4000,
          amountCents: 72000
        },
        {
          project: 'Dev Ops',
          description: 'Wartung',
          hours: 57 + 10 / 60,
          rateCents: 4000,
          amountCents: 228667
        }
      ]
    })
  })

  it('extracts billable hours as line items', async () => {
    const october = await extractDocument(directPdf())
    expect(october).toMatchObject({
      kind: 'direct',
      lineItems: [
        {
          project: 'Backend',
          description: 'Analyse',
          hours: 20 + 16 / 60,
          rateCents: 4000,
          amountCents: 81067
        },
        {
          project: 'Frontend',
          description: 'Umsetzung',
          hours: 2 + 50 / 60,
          rateCents: 4000,
          amountCents: 11333
        },
        {
          project: 'Code Supervision',
          description: 'Besprechungen',
          hours: 35 + 15 / 60,
          rateCents: 4000,
          amountCents: 141000
        },
        {
          project: 'Dev Ops',
          description: 'Wartung',
          hours: 10 + 20 / 60,
          rateCents: 4000,
          amountCents: 41333
        }
      ]
    })

    const september = await extractDocument(zeroPaddedPdf())
    expect(september).toMatchObject({
      kind: 'direct',
      lineItems: [
        {
          project: 'Backend',
          description: 'Analyse',
          hours: 13 + 40 / 60,
          rateCents: 4000,
          amountCents: 54667
        },
        {
          project: 'Frontend',
          description: 'Unterlagen',
          hours: 1 + 37 / 60,
          rateCents: 4000,
          amountCents: 6467
        },
        {
          project: 'Code Supervision',
          description: 'Besprechungen',
          hours: 11 + 10 / 60,
          rateCents: 4000,
          amountCents: 44667
        },
        {
          project: 'Dev Ops',
          description: 'Wartung',
          hours: 7,
          rateCents: 4000,
          amountCents: 28000
        },
        {
          project: 'Altes Honorar',
          description: 'Reviews',
          hours: 3 + 5 / 60,
          rateCents: 2000,
          amountCents: 6167
        }
      ]
    })
  })
})

describe('Junico income parser', () => {
  it('extracts the taxed fixture with decimal hours', async () => {
    const extracted = await extractDocument(taxedPdf())
    expect(extracted).toMatchObject({
      kind: 'junico-income',
      invoiceNumber: 'JU-2600000001',
      issueDate: '2027-02-01',
      year: 2027,
      month: 1,
      clientName: 'Musterfirma Solutions GmbH',
      clientVatId: 'DE123456789',
      netAmountCents: 69000,
      vatAmountCents: 13110,
      grossAmountCents: 82110,
      vatRateBasisPoints: 1900,
      paymentPeriodDays: 30,
      paymentDueDate: '2027-03-03',
      lineItem: {
        description: 'Musterprojekt',
        hours: 11.5,
        rateCents: 6000,
        amountCents: 69000
      }
    })
  })

  it('extracts the exempt fixture with its tax treatment', async () => {
    const extracted = await extractDocument(exemptPdf())
    expect(extracted).toMatchObject({
      kind: 'junico-income',
      invoiceNumber: 'JU-2600000002',
      clientName: 'Muster-Tech GmbH',
      netAmountCents: 56000,
      vatAmountCents: 0,
      grossAmountCents: 56000,
      vatRateBasisPoints: null,
      paymentDueDate: '2027-02-15',
      taxTreatmentText: 'Steuerfreie Unterrichtsleistung gemäß § 4 Nr. 21 UStG.',
      lineItem: {
        description: 'Workshops',
        hours: 14,
        rateCents: 4000,
        amountCents: 56000
      }
    })
  })
})

describe('German amount parsing', () => {
  it.each([
    ['1.050,00 €', 105000],
    ['1.234.567,89 €', 123456789],
    ['250,00', 25000],
    ['1.050', 105000],
    ['42', 4200],
    ['0,00', 0]
  ])('parses %s as %i cents', (text, cents) => {
    expect(parseAmountCents(text)).toBe(cents)
  })
})

describe('Junico fee parser', () => {
  it('extracts the fee with its linked income invoice', async () => {
    const extracted = await extractDocument(feePdf())
    expect(extracted).toMatchObject({
      kind: 'junico-fee',
      invoiceNumber: '2711000001',
      relatedInvoiceNumber: 'JU-2600000002',
      issueDate: '2027-02-01',
      year: 2027,
      month: 1,
      feeBaseCents: 56000,
      feePercent: 10,
      netAmountCents: 5600,
      vatAmountCents: 1064,
      grossAmountCents: 6664
    })
  })
})
