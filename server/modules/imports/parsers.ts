import type { ImportKind, ExtractedDocument, ExtractedLineItem, ExtractedDirectLineItem } from '#shared/schemas/imports'
import type { PdfPageText, PdfTextItem } from './pdf'
import { extractPdfText, LINE_TOLERANCE } from './pdf'

const germanMonths: Record<string, number> = {
  januar: 1,
  februar: 2,
  märz: 3,
  april: 4,
  mai: 5,
  juni: 6,
  juli: 7,
  august: 8,
  september: 9,
  oktober: 10,
  november: 11,
  dezember: 12
}

const hoursPattern = /([\d.,]+) Stunden × ([\d.,]+) €/
const feePattern = /([\d.,]+) € × (\d+) % Community Fee/
const directPaymentPattern = /innerhalb von (\d+) Tagen/
const junicoPaymentPattern = /innerhalb von (\d+) Tagen \(bis zum (\d{1,2}\.\d{1,2}\.\d{4})\)/

// German amounts use a dot as the thousands separator and a comma as the
// decimal separator. A lone dot is therefore always a thousands separator.
export function parseAmountCents(text: string): number {
  const cleaned = text.replace(/[^\d.,-]/g, '')
  const normalized = cleaned.includes(',')
    ? cleaned.replace(/\./g, '').replace(',', '.')
    : cleaned.replace(/\./g, '')
  const value = Number(normalized)
  if (Number.isNaN(value)) {
    throw new Error(`Could not parse amount: ${text}`)
  }
  return Math.round(value * 100)
}

function parseHours(text: string): number {
  const value = Number(text.replace(',', '.'))
  if (Number.isNaN(value)) {
    throw new Error(`Could not parse hours: ${text}`)
  }
  return value
}

// Invoices may write dates unpadded (4.11.2025); normalize to ISO.
function parseDateIso(text: string): string {
  const match = /^(\d{1,2})\.(\d{1,2})\.(\d{4})$/.exec(text)
  if (!match || !match[1] || !match[2] || !match[3]) {
    throw new Error(`Could not parse date: ${text}`)
  }
  return `${match[3]}-${match[2].padStart(2, '0')}-${match[1].padStart(2, '0')}`
}

// Handwritten invoices may zero-pad the sequence (09/2026). The app's own
// numbering is unpadded (`${sequence}/${year}`), so normalize to keep the
// schema pattern, duplicate detection, and the counter lineage consistent.
function parseInvoiceNumber(text: string): string {
  const [sequence, year] = text.split('/')
  return `${Number(sequence)}/${year}`
}

function parseGermanMonth(name: string): number {
  const month = germanMonths[name.toLowerCase()]
  if (!month) {
    throw new Error(`Could not parse month: ${name}`)
  }
  return month
}

function findLine(pages: PdfPageText[], pattern: RegExp) {
  for (const page of pages) {
    const line = page.lines.find(line => pattern.test(line.text))
    if (line) {
      return line
    }
  }
  return null
}

function firstMatch(pages: PdfPageText[], pattern: RegExp): RegExpExecArray {
  for (const page of pages) {
    for (const line of page.lines) {
      const match = pattern.exec(line.text)
      if (match) {
        return match
      }
    }
  }
  throw new Error(`Could not find ${pattern.source} in document`)
}

function optionalMatch(pages: PdfPageText[], pattern: RegExp): RegExpExecArray | null {
  for (const page of pages) {
    for (const line of page.lines) {
      const match = pattern.exec(line.text)
      if (match) {
        return match
      }
    }
  }
  return null
}

function group(match: RegExpExecArray, index: number): string {
  const value = match[index]
  if (value === undefined) {
    throw new Error(`Missing capture group ${index} in: ${match[0]}`)
  }
  return value
}

function itemsNear(pages: PdfPageText[], y: number, tolerance: number): PdfTextItem[] {
  for (const page of pages) {
    const items = page.items.filter(item => Math.abs(item.y - y) <= tolerance)
    if (items.length) {
      return items.sort((a, b) => a.x - b.x)
    }
  }
  return []
}

// The direct template prints its work table in fixed columns. All cells of a
// row share one y; wrapped text continues on its own lines 12-13pt below the
// row, inside the project or description column only.
function parseDirectLineItems(pages: PdfPageText[]): ExtractedDirectLineItem[] {
  const firstPage = pages[0]
  if (!firstPage) {
    return []
  }
  // Legacy Kleinunternehmer invoices end the table with a Summe row instead
  // of a Nettobetrag line.
  const boundLine = findLine(pages, /Nettobetrag/) ?? findLine(pages, /Summe/)
  const projektItem = firstPage.items.find(item => item.text === 'Projekt')
  if (!boundLine || !projektItem) {
    return []
  }
  const headerRow = itemsNear(pages, projektItem.y, LINE_TOLERANCE)
  const columnX = (label: string) => headerRow.find(item => item.text === label)?.x
  const stundenX = columnX('Stunden')
  const minutenX = columnX('Minuten')
  const taetigkeitX = columnX('Tätigkeit')
  const stundensatzX = columnX('Stundensatz')
  const verguetungX = columnX('Vergütung')
  if (stundenX === undefined || minutenX === undefined || taetigkeitX === undefined
    || stundensatzX === undefined || verguetungX === undefined) {
    return []
  }

  const inRange = (item: PdfTextItem, left: number, right: number) =>
    item.x >= left && item.x < right

  // A row y must carry numbers in both the hours and the minutes column;
  // that filters wrapped project names, which only reach the project column.
  const rowYs = [...new Set(firstPage.items
    .filter(item =>
      item.y < projektItem.y - LINE_TOLERANCE
      && item.y > boundLine.y
      && inRange(item, stundenX - 5, minutenX - 5)
      && item.text !== '€')
    .map(item => item.y))]
    .filter(rowY => itemsNear(pages, rowY, LINE_TOLERANCE).some(item =>
      inRange(item, minutenX - 5, taetigkeitX - 5) && item.text !== '€'))
    .sort((a, b) => b - a)

  const lineItems: ExtractedDirectLineItem[] = []
  for (const [index, rowY] of rowYs.entries()) {
    const rowItems = itemsNear(pages, rowY, LINE_TOLERANCE)
    const hoursItem = rowItems.find(item => inRange(item, stundenX - 5, minutenX - 5) && item.text !== '€')
    const minutesItem = rowItems.find(item => inRange(item, minutenX - 5, taetigkeitX - 5) && item.text !== '€')
    const rateItem = rowItems.find(item => inRange(item, stundensatzX - 5, verguetungX - 5) && item.text !== '€')
    const amountItem = rowItems.find(item => item.x >= verguetungX - 5 && item.text !== '€')
    if (!hoursItem || !minutesItem || !rateItem || !amountItem) {
      continue
    }
    const nextRowY = rowYs[index + 1]
    const rowProject = firstPage.items
      .filter(item =>
        inRange(item, projektItem.x - 5, stundenX - 5)
        && Math.abs(item.y - rowY) <= LINE_TOLERANCE)
      .sort((a, b) => a.x - b.x)
    const projectContinuationItems = firstPage.items
      .filter(item =>
        inRange(item, projektItem.x - 5, stundenX - 5)
        && item.y < rowY - LINE_TOLERANCE
        && item.y > (nextRowY ?? boundLine.y) + LINE_TOLERANCE)
      .sort((a, b) => b.y - a.y)
    const project = [...rowProject, ...projectContinuationItems]
      .map(item => item.text)
      .join(' ')
      .replace(/\s+/g, ' ')
      // Wrapped words hyphenate at the break: 'Gesetzesaktualisie- rungen'.
      .replace(/- /g, '')
      .trim()
    if (project === 'Übertrag') {
      // Subtotal row carried over from the previous page — not a work item.
      continue
    }
    const rowDescription = firstPage.items
      .filter(item =>
        inRange(item, taetigkeitX - 5, stundensatzX - 5)
        && Math.abs(item.y - rowY) <= LINE_TOLERANCE)
      .sort((a, b) => a.x - b.x)
    const continuationItems = firstPage.items
      .filter(item =>
        inRange(item, taetigkeitX - 5, stundensatzX - 5)
        && item.y < rowY - LINE_TOLERANCE
        && item.y > (nextRowY ?? boundLine.y) + LINE_TOLERANCE)
      .sort((a, b) => b.y - a.y)
    const description = [...rowDescription, ...continuationItems]
      .map(item => item.text)
      .join(' ')
      .replace(/\s+/g, ' ')
      .replace(/- /g, '')
      .trim()
    lineItems.push({
      project,
      description,
      hours: Number(hoursItem.text) + Number(minutesItem.text) / 60,
      rateCents: parseAmountCents(rateItem.text),
      amountCents: parseAmountCents(amountItem.text)
    })
  }
  return lineItems
}

function parsePeriodMonthYear(text: string): { year: number, month: number } {
  const match = /([\p{L}]+) (\d{4})/u.exec(text)
  if (!match || !match[1] || !match[2]) {
    throw new Error(`Could not parse billing period: ${text}`)
  }
  return { year: Number(match[2]), month: parseGermanMonth(match[1]) }
}

function parseDirectInvoice(pages: PdfPageText[]): ExtractedDocument {
  const invoiceNumber = parseInvoiceNumber(group(firstMatch(pages, /Rechnungsnummer: (\d+\/\d{4})/), 1))

  const firstPage = pages[0]
  if (!firstPage) {
    throw new Error('The document has no pages')
  }
  const leftItems = firstPage.items.filter(item => item.x < 200).sort((a, b) => b.y - a.y)
  const numberItem = firstPage.items.find(item => item.text.includes('Rechnungsnummer'))
  const topItem = leftItems[0]
  if (!topItem || !numberItem) {
    throw new Error('Could not find the invoice header')
  }
  const recipientItems = leftItems.filter(item => item.y < topItem.y && item.y > numberItem.y)
  const recipientName = recipientItems[0]
  if (!recipientName) {
    throw new Error('Could not find the invoice recipient')
  }
  const clientName = recipientName.text
  const clientAddress = recipientItems.slice(1).map(item => item.text).join('\n')

  const issueDate = parseDateIso(group(firstMatch(pages, /den (\d{1,2}\.\d{1,2}\.\d{4})/), 1))
  const { year, month } = parsePeriodMonthYear(group(firstMatch(pages, /Rechnung für (\p{L}+) (\d{4})/u), 0))

  // Legacy Kleinunternehmer templates print a `Summe <hours> <minutes> <total>€`
  // row instead of Nettobetrag and VAT lines. First page only: the detailed
  // report pages behind the invoice carry their own Summe rows.
  const summeMatch = optionalMatch([firstPage], /Summe (\d+) (\d+) ([\d.,]+) ?€/)
  let netAmountCents: number
  let grossAmountCents: number
  let vatRateBasisPoints: number | undefined
  let vatAmountCents: number | undefined
  if (summeMatch) {
    netAmountCents = parseAmountCents(group(summeMatch, 3))
    grossAmountCents = netAmountCents
    vatRateBasisPoints = 0
    vatAmountCents = 0
  } else {
    netAmountCents = parseAmountCents(group(firstMatch(pages, /Nettobetrag ([\d.,]+) €/), 1))
    try {
      const vatMatch = firstMatch(pages, /Zzgl\. Umsatzsteuer \((\d+)%\) ([\d.,]+) €/)
      vatRateBasisPoints = Number(group(vatMatch, 1)) * 100
      vatAmountCents = parseAmountCents(group(vatMatch, 2))
    } catch {
      // Some layouts print the VAT amount as its own text item a few points
      // above the label baseline, so both never share an extracted line.
      const labelPattern = /Zzgl\. Umsatzsteuer \((\d+)%\)/
      for (const page of pages) {
        const label = page.items.find(item => labelPattern.test(item.text))
        if (!label) {
          continue
        }
        const rate = Number(labelPattern.exec(label.text)?.[1])
        // The euro sign can be its own text item, so match the number (with
        // a decimal comma) instead of the currency symbol.
        const amount = page.items.find(item =>
          item !== label
          && item.x > label.x
          && Math.abs(item.y - label.y) <= 2 * LINE_TOLERANCE
          && /\d,\d\d/.test(item.text)
        )
        if (rate && amount) {
          vatRateBasisPoints = rate * 100
          vatAmountCents = parseAmountCents(amount.text)
          break
        }
      }
      if (vatRateBasisPoints === undefined || vatAmountCents === undefined) {
        throw new Error('Could not find the VAT amount')
      }
    }
    grossAmountCents = parseAmountCents(group(firstMatch(pages, /Bruttobetrag ([\d.,]+) €/), 1))
  }

  const paymentMatch = optionalMatch(pages, directPaymentPattern)

  return {
    kind: 'direct',
    invoiceNumber,
    issueDate,
    year,
    month,
    clientName,
    clientAddress,
    vatRateBasisPoints,
    netAmountCents,
    vatAmountCents,
    grossAmountCents,
    paymentPeriodDays: paymentMatch ? Number(group(paymentMatch, 1)) : null,
    lineItems: parseDirectLineItems(pages)
  }
}

function parseJunicoParties(pages: PdfPageText[]) {
  const firstPage = pages[0]
  if (!firstPage) {
    throw new Error('The document has no pages')
  }
  const recipientLabel = firstPage.items.find(item => item.text === 'Leistungsempfänger:in')
  if (!recipientLabel) {
    throw new Error('Could not find Leistungsempfänger:in')
  }

  const blockItems = firstPage.items
    .filter(item => item.x >= 250 && item.x <= 450 && item.y < recipientLabel.y)
    .sort((a, b) => b.y - a.y)
  const germanyIndex = blockItems.findIndex(item => item.text === 'Deutschland')
  const clientBlock = blockItems.slice(0, germanyIndex === -1 ? blockItems.length : germanyIndex + 1)
  const clientNameItem = clientBlock[0]
  if (!clientNameItem) {
    throw new Error('Could not find the invoice recipient')
  }

  const clientName = clientNameItem.text
  const clientAddress = clientBlock.slice(1).map(item => item.text).join('\n')
  const vatItem = firstPage.items.find(item =>
    item.x > 450 && Math.abs(item.y - clientNameItem.y) <= LINE_TOLERANCE && /^DE\d{9}/.test(item.text))

  return { clientName, clientAddress, clientVatId: vatItem?.text ?? null }
}

function parseIssueData(pages: PdfPageText[]) {
  const match = firstMatch(pages, /Leistungszeitraum ([\p{L}]+) (\d{4}) [^,]*, (\d{2}\.\d{2}\.\d{4})/u)
  return {
    year: Number(group(match, 2)),
    month: parseGermanMonth(group(match, 1)),
    issueDate: parseDateIso(group(match, 3))
  }
}

function parseJunicoIncome(pages: PdfPageText[]): ExtractedDocument {
  const invoiceNumber = group(firstMatch(pages, /Rechnungsnummer (JU-\d+)/), 1)
  const { clientName, clientAddress, clientVatId } = parseJunicoParties(pages)
  const { year, month, issueDate } = parseIssueData(pages)

  const netMatch = optionalMatch(pages, /Netto ([\d.,]+) €/)
  let netAmountCents: number
  let vatAmountCents: number
  let grossAmountCents: number
  let vatRateBasisPoints: number | null
  let taxTreatmentText: string | null

  if (netMatch) {
    netAmountCents = parseAmountCents(group(netMatch, 1))
    const vatMatch = firstMatch(pages, /(\d+) % USt\. ([\d.,]+) €/)
    vatRateBasisPoints = Number(group(vatMatch, 1)) * 100
    vatAmountCents = parseAmountCents(group(vatMatch, 2))
    grossAmountCents = parseAmountCents(group(firstMatch(pages, /Brutto ([\d.,]+) €/), 1))
    taxTreatmentText = null
  } else {
    const grossLine = findLine(pages, /Gesamt ([\d.,]+) €/)
    if (!grossLine) {
      throw new Error('Could not find the Gesamt total')
    }
    grossAmountCents = parseAmountCents(group(/Gesamt ([\d.,]+) €/.exec(grossLine.text)!, 1))
    netAmountCents = grossAmountCents
    vatAmountCents = 0
    vatRateBasisPoints = null
    taxTreatmentText = itemsNear(pages, grossLine.y, LINE_TOLERANCE)
      .filter(item => item.x < 250)
      .map(item => item.text)
      .join(' ')
      .trim() || null
  }

  const paymentMatch = optionalMatch(pages, junicoPaymentPattern)
  const paymentPeriodDays = paymentMatch ? Number(group(paymentMatch, 1)) : null
  const paymentDueDate = paymentMatch ? parseDateIso(group(paymentMatch, 2)) : null

  const hoursLine = findLine(pages, hoursPattern)
  const hoursItem = hoursLine
    ? itemsNear(pages, hoursLine.y, LINE_TOLERANCE).find(item => item.x < 250 && hoursPattern.test(item.text))
    : undefined
  let lineItem: ExtractedLineItem | null = null
  if (hoursItem) {
    const hoursMatch = hoursPattern.exec(hoursItem.text)
    if (hoursMatch && hoursMatch[1] && hoursMatch[2]) {
      const descriptionItem = pages[0]?.items
        .filter(item => item.x < 250 && item.y > hoursItem.y)
        .sort((a, b) => a.y - b.y)[0]
      const amountItem = descriptionItem
        ? pages[0]?.items
          .filter(item => item.x > 400 && item.y > hoursItem.y && item.y <= descriptionItem.y)
          .sort((a, b) => a.x - b.x)[0]
        : undefined
      if (descriptionItem && amountItem) {
        lineItem = {
          description: descriptionItem.text,
          hours: parseHours(hoursMatch[1]),
          rateCents: parseAmountCents(hoursMatch[2]),
          amountCents: parseAmountCents(amountItem.text)
        }
      }
    }
  }

  return {
    kind: 'junico-income',
    invoiceNumber,
    issueDate,
    year,
    month,
    clientName,
    clientAddress,
    clientVatId,
    vatRateBasisPoints,
    netAmountCents,
    vatAmountCents,
    grossAmountCents,
    taxTreatmentText,
    paymentPeriodDays,
    paymentDueDate,
    lineItem
  }
}

function parseJunicoFee(pages: PdfPageText[]): ExtractedDocument {
  const invoiceNumber = group(firstMatch(pages, /Rechnungsnummer (\d+)/), 1)
  const relatedMatch = optionalMatch(pages, /Community Fee zur Rechnung (JU-\d+)/)
  const { year, month, issueDate } = parseIssueData(pages)

  const feeMatch = firstMatch(pages, feePattern)
  const netAmountCents = parseAmountCents(group(firstMatch(pages, /Netto ([\d.,]+) €/), 1))
  const vatMatch = firstMatch(pages, /(\d+) % USt\. ([\d.,]+) €/)
  const vatAmountCents = parseAmountCents(group(vatMatch, 2))
  const grossAmountCents = parseAmountCents(group(firstMatch(pages, /Brutto ([\d.,]+) €/), 1))

  return {
    kind: 'junico-fee',
    invoiceNumber,
    relatedInvoiceNumber: relatedMatch ? group(relatedMatch, 1) : null,
    issueDate,
    year,
    month,
    // Junico fees are platform fees; the review UI can change the category.
    category: 'platform_fee',
    feeBaseCents: parseAmountCents(group(feeMatch, 1)),
    feePercent: Number(group(feeMatch, 2)),
    netAmountCents,
    vatAmountCents,
    grossAmountCents
  }
}

export function detectImportKind(pages: PdfPageText[]): ImportKind | null {
  const firstPage = pages[0]
  if (!firstPage) {
    return null
  }
  const firstPageText = firstPage.lines.map(line => line.text).join('\n')
  if (/Community Fee/.test(firstPageText)) {
    return 'junico-fee'
  }
  if (/Honorar/.test(firstPageText) && /Leistungsempfänger:in/.test(firstPageText)) {
    return 'junico-income'
  }
  if (/Rechnungsnummer: \d+\/\d{4}/.test(firstPageText) && /Nettobetrag|Summe/.test(firstPageText)) {
    return 'direct'
  }
  return null
}

export async function extractDocument(data: Buffer): Promise<ExtractedDocument> {
  const pages = await extractPdfText(data)
  const kind = detectImportKind(pages)
  if (kind === 'junico-fee') {
    return parseJunicoFee(pages)
  }
  if (kind === 'junico-income') {
    return parseJunicoIncome(pages)
  }
  if (kind === 'direct') {
    return parseDirectInvoice(pages)
  }
  throw new Error('Unrecognized invoice document')
}
