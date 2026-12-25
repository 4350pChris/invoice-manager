// Generates synthetic invoice PDF fixtures for the parser tests.
// All names, addresses, VAT IDs and amounts are invented. Run with:
//   node scripts/generate-fixtures.mjs
import { mkdirSync, writeFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { dirname, join } from 'node:path'

const outDir = join(dirname(fileURLToPath(import.meta.url)), '..', 'test', 'fixtures')

function escapeText(text) {
  return text.replace(/\\/g, '\\\\').replace(/\(/g, '\\(').replace(/\)/g, '\\)')
}

// One BT/ET block per item keeps every item separate for text extraction.
// Helvetica with WinAnsiEncoding covers the used German characters. The euro
// sign sits at 0x80 in WinAnsi, which plain latin1 encoding cannot express.
function encodeWinAnsi(text) {
  const parts = text.split('€')
  const chunks = []
  parts.forEach((part, index) => {
    if (index > 0) {
      chunks.push(Buffer.from([0x80]))
    }
    chunks.push(Buffer.from(part, 'latin1'))
  })
  return Buffer.concat(chunks)
}

function buildPdf(pages) {
  const objects = []
  const pageCount = pages.length
  const fontId = 3
  const pageIds = pages.map((_, index) => 4 + index * 2)
  const contentIds = pages.map((_, index) => 5 + index * 2)

  objects[1] = '<< /Type /Catalog /Pages 2 0 R >>'
  objects[2] = `<< /Type /Pages /Kids [${pageIds.map(id => `${id} 0 R`).join(' ')}] /Count ${pageCount} >>`
  objects[fontId] = '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>'

  pages.forEach((items, index) => {
    const stream = Buffer.concat(items.flatMap(item => [
      Buffer.from(`BT\n/F1 11 Tf\n${item.x} ${item.y} Td\n(`, 'latin1'),
      encodeWinAnsi(escapeText(item.text)),
      Buffer.from(') Tj\nET\n', 'latin1')
    ]))
    objects[pageIds[index]] = `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] /Resources << /Font << /F1 ${fontId} 0 R >> >> /Contents ${contentIds[index]} 0 R >>`
    objects[contentIds[index]] = { stream }
  })

  const chunks = [Buffer.from('%PDF-1.4\n', 'latin1')]
  const offsets = new Map()
  for (const [id, body] of Object.entries(objects)) {
    offsets.set(Number(id), Buffer.concat(chunks).length)
    const header = `${id} 0 obj\n`
    const value = typeof body === 'string'
      ? Buffer.from(`${body}\nendobj\n`, 'latin1')
      : Buffer.concat([
          Buffer.from(`<< /Length ${body.stream.length} >>\nstream\n`, 'latin1'),
          body.stream,
          Buffer.from('\nendstream\nendobj\n', 'latin1')
        ])
    chunks.push(Buffer.from(header, 'latin1'))
    chunks.push(value)
  }

  const total = Buffer.concat(chunks).length
  const maxId = objects.length - 1
  let xref = `xref\n0 ${maxId + 1}\n0000000000 65535 f \n`
  for (let id = 1; id <= maxId; id++) {
    xref += `${String(offsets.get(id)).padStart(10, '0')} 00000 n \n`
  }
  xref += `trailer\n<< /Size ${maxId + 1} /Root 1 0 R >>\nstartxref\n${total}\n%%EOF\n`
  chunks.push(Buffer.from(xref, 'latin1'))
  return Buffer.concat(chunks)
}

const fixtures = {
  // Direct invoice, October, one work table with four rows.
  'direct-october.pdf': [[
    { x: 50, y: 780, text: 'Musterdienstleister' },
    { x: 50, y: 720, text: 'Beispiel GmbH' },
    { x: 50, y: 700, text: 'Musterstraße 1' },
    { x: 50, y: 680, text: '12345 Musterstadt' },
    { x: 50, y: 630, text: 'Rechnungsnummer: 10/2026' },
    { x: 300, y: 600, text: 'Musterstadt, den 03.11.2026' },
    { x: 50, y: 570, text: 'Rechnung für Oktober 2026' },
    { x: 50, y: 540, text: 'Projekt' },
    { x: 200, y: 540, text: 'Stunden' },
    { x: 260, y: 540, text: 'Minuten' },
    { x: 320, y: 540, text: 'Tätigkeit' },
    { x: 440, y: 540, text: 'Stundensatz' },
    { x: 520, y: 540, text: 'Vergütung' },
    { x: 50, y: 510, text: 'Backend' },
    { x: 195, y: 510, text: '20' },
    { x: 255, y: 510, text: '16' },
    { x: 315, y: 510, text: 'Analyse' },
    { x: 435, y: 510, text: '40,00 €' },
    { x: 515, y: 510, text: '810,67 €' },
    { x: 50, y: 480, text: 'Frontend' },
    { x: 195, y: 480, text: '2' },
    { x: 255, y: 480, text: '50' },
    { x: 315, y: 480, text: 'Umsetzung' },
    { x: 435, y: 480, text: '40,00 €' },
    { x: 515, y: 480, text: '113,33 €' },
    { x: 50, y: 450, text: 'Code Supervision' },
    { x: 195, y: 450, text: '35' },
    { x: 255, y: 450, text: '15' },
    { x: 315, y: 450, text: 'Besprechungen' },
    { x: 435, y: 450, text: '40,00 €' },
    { x: 515, y: 450, text: '1.410,00 €' },
    { x: 50, y: 420, text: 'Dev Ops' },
    { x: 195, y: 420, text: '10' },
    { x: 255, y: 420, text: '20' },
    { x: 315, y: 420, text: 'Wartung' },
    { x: 435, y: 420, text: '40,00 €' },
    { x: 515, y: 420, text: '413,33 €' },
    { x: 50, y: 360, text: 'Nettobetrag 2.747,33 €' },
    { x: 50, y: 340, text: 'Zzgl. Umsatzsteuer (19%) 521,99 €' },
    { x: 50, y: 320, text: 'Bruttobetrag 3.269,32 €' },
    { x: 50, y: 280, text: 'Zahlbar innerhalb von 30 Tagen.' }
  ]],

  // Direct invoice with a zero-padded sequence and a legacy hourly rate.
  'direct-september.pdf': [[
    { x: 50, y: 780, text: 'Musterdienstleister' },
    { x: 50, y: 720, text: 'Beispiel GmbH' },
    { x: 50, y: 700, text: 'Musterstraße 1' },
    { x: 50, y: 680, text: '12345 Musterstadt' },
    { x: 50, y: 630, text: 'Rechnungsnummer: 09/2026' },
    { x: 300, y: 600, text: 'Musterstadt, den 08.10.2026' },
    { x: 50, y: 570, text: 'Rechnung für September 2026' },
    { x: 50, y: 540, text: 'Projekt' },
    { x: 200, y: 540, text: 'Stunden' },
    { x: 260, y: 540, text: 'Minuten' },
    { x: 320, y: 540, text: 'Tätigkeit' },
    { x: 440, y: 540, text: 'Stundensatz' },
    { x: 520, y: 540, text: 'Vergütung' },
    { x: 50, y: 510, text: 'Backend' },
    { x: 195, y: 510, text: '13' },
    { x: 255, y: 510, text: '40' },
    { x: 315, y: 510, text: 'Analyse' },
    { x: 435, y: 510, text: '40,00 €' },
    { x: 515, y: 510, text: '546,67 €' },
    { x: 50, y: 480, text: 'Frontend' },
    { x: 195, y: 480, text: '1' },
    { x: 255, y: 480, text: '37' },
    { x: 315, y: 480, text: 'Unterlagen' },
    { x: 435, y: 480, text: '40,00 €' },
    { x: 515, y: 480, text: '64,67 €' },
    { x: 50, y: 450, text: 'Code Supervision' },
    { x: 195, y: 450, text: '11' },
    { x: 255, y: 450, text: '10' },
    { x: 315, y: 450, text: 'Besprechungen' },
    { x: 435, y: 450, text: '40,00 €' },
    { x: 515, y: 450, text: '446,67 €' },
    { x: 50, y: 420, text: 'Dev Ops' },
    { x: 195, y: 420, text: '7' },
    { x: 255, y: 420, text: '0' },
    { x: 315, y: 420, text: 'Wartung' },
    { x: 435, y: 420, text: '40,00 €' },
    { x: 515, y: 420, text: '280,00 €' },
    { x: 50, y: 390, text: 'Altes Honorar' },
    { x: 195, y: 390, text: '3' },
    { x: 255, y: 390, text: '5' },
    { x: 315, y: 390, text: 'Reviews' },
    { x: 435, y: 390, text: '20,00 €' },
    { x: 515, y: 390, text: '61,67 €' },
    { x: 50, y: 330, text: 'Nettobetrag 1.399,68 €' },
    { x: 50, y: 310, text: 'Zzgl. Umsatzsteuer (19%) 265,94 €' },
    { x: 50, y: 290, text: 'Bruttobetrag 1.665,62 €' },
    { x: 50, y: 250, text: 'Zahlbar innerhalb von 30 Tagen.' }
  ]],

  // Direct invoice where the VAT amount is a separate text item a few
  // points above the label baseline (split line in extraction).
  'direct-split-vat.pdf': [[
    { x: 50, y: 780, text: 'Musterdienstleister' },
    { x: 50, y: 720, text: 'Beispiel GmbH' },
    { x: 50, y: 700, text: 'Musterstraße 1' },
    { x: 50, y: 680, text: '12345 Musterstadt' },
    { x: 50, y: 630, text: 'Rechnungsnummer: 12/2026' },
    { x: 300, y: 600, text: 'Musterstadt, den 03.11.2026' },
    { x: 50, y: 570, text: 'Rechnung für Oktober 2026' },
    { x: 50, y: 540, text: 'Projekt' },
    { x: 200, y: 540, text: 'Stunden' },
    { x: 260, y: 540, text: 'Minuten' },
    { x: 320, y: 540, text: 'Tätigkeit' },
    { x: 440, y: 540, text: 'Stundensatz' },
    { x: 520, y: 540, text: 'Vergütung' },
    { x: 50, y: 510, text: 'Backend' },
    { x: 195, y: 510, text: '20' },
    { x: 255, y: 510, text: '16' },
    { x: 315, y: 510, text: 'Analyse' },
    { x: 435, y: 510, text: '40,00 €' },
    { x: 515, y: 510, text: '810,67 €' },
    { x: 50, y: 360, text: 'Nettobetrag 2.747,33 €' },
    { x: 50, y: 340, text: 'Zzgl. Umsatzsteuer (19%)' },
    { x: 520, y: 337, text: '521,99 €' },
    { x: 50, y: 320, text: 'Bruttobetrag 3.269,32 €' },
    { x: 50, y: 280, text: 'Zahlbar innerhalb von 30 Tagen.' }
  ]],

  // Direct invoice with an unpadded issue date (4.11.2025).
  'direct-unpadded-date.pdf': [[
    { x: 50, y: 780, text: 'Musterdienstleister' },
    { x: 50, y: 720, text: 'Beispiel GmbH' },
    { x: 50, y: 700, text: 'Musterstraße 1' },
    { x: 50, y: 680, text: '12345 Musterstadt' },
    { x: 50, y: 630, text: 'Rechnungsnummer: 11/2025' },
    { x: 300, y: 600, text: 'Musterstadt, den 4.11.2025' },
    { x: 50, y: 570, text: 'Rechnung für Oktober 2025' },
    { x: 50, y: 540, text: 'Projekt' },
    { x: 200, y: 540, text: 'Stunden' },
    { x: 260, y: 540, text: 'Minuten' },
    { x: 320, y: 540, text: 'Tätigkeit' },
    { x: 440, y: 540, text: 'Stundensatz' },
    { x: 520, y: 540, text: 'Vergütung' },
    { x: 50, y: 510, text: 'Backend' },
    { x: 195, y: 510, text: '20' },
    { x: 255, y: 510, text: '16' },
    { x: 315, y: 510, text: 'Analyse' },
    { x: 435, y: 510, text: '40,00 €' },
    { x: 515, y: 510, text: '810,67 €' },
    { x: 50, y: 360, text: 'Nettobetrag 2.747,33 €' },
    { x: 50, y: 340, text: 'Zzgl. Umsatzsteuer (19%) 521,99 €' },
    { x: 50, y: 320, text: 'Bruttobetrag 3.269,32 €' },
    { x: 50, y: 280, text: 'Zahlbar innerhalb von 30 Tagen.' }
  ]],

  // Legacy Kleinunternehmer template: no VAT or total lines, the table ends
  // with a Summe row (no space before the euro sign), a hyphen-wrapped project
  // name, an Übertrag subtotal row and a §19 note on the second page.
  'direct-legacy.pdf': [[
    { x: 50, y: 780, text: 'Musterdienstleister' },
    { x: 50, y: 720, text: 'Beispiel GmbH' },
    { x: 50, y: 700, text: 'Musterstraße 1' },
    { x: 50, y: 680, text: '12345 Musterstadt' },
    { x: 50, y: 630, text: 'Rechnungsnummer: 4/2023' },
    { x: 300, y: 600, text: 'Musterstadt, den 02.05.2023' },
    { x: 50, y: 570, text: 'Rechnung für April 2023' },
    { x: 50, y: 540, text: 'Projekt' },
    { x: 200, y: 540, text: 'Stunden' },
    { x: 260, y: 540, text: 'Minuten' },
    { x: 320, y: 540, text: 'Tätigkeit' },
    { x: 440, y: 540, text: 'Stundensatz' },
    { x: 520, y: 540, text: 'Vergütung' },
    { x: 50, y: 510, text: 'Gesetzesaktualisie-' },
    { x: 195, y: 510, text: '5' },
    { x: 255, y: 510, text: '30' },
    { x: 315, y: 510, text: 'Updates' },
    { x: 435, y: 510, text: '40,00 €' },
    { x: 515, y: 510, text: '220,00 €' },
    { x: 50, y: 497, text: 'rungen' },
    { x: 50, y: 470, text: 'Frontend' },
    { x: 195, y: 470, text: '2' },
    { x: 255, y: 470, text: '50' },
    { x: 315, y: 470, text: 'Umsetzung' },
    { x: 435, y: 470, text: '40,00 €' },
    { x: 515, y: 470, text: '113,33 €' },
    { x: 50, y: 440, text: 'Übertrag' },
    { x: 195, y: 440, text: '8' },
    { x: 255, y: 440, text: '20' },
    { x: 435, y: 440, text: '40,00 €' },
    { x: 515, y: 440, text: '333,33 €' },
    { x: 50, y: 410, text: 'Backend' },
    { x: 195, y: 410, text: '18' },
    { x: 255, y: 410, text: '0' },
    { x: 315, y: 410, text: 'Analyse' },
    { x: 435, y: 410, text: '40,00 €' },
    { x: 515, y: 410, text: '720,00 €' },
    { x: 50, y: 380, text: 'Dev Ops' },
    { x: 195, y: 380, text: '57' },
    { x: 255, y: 380, text: '10' },
    { x: 315, y: 380, text: 'Wartung' },
    { x: 435, y: 380, text: '40,00 €' },
    { x: 515, y: 380, text: '2.286,67 €' },
    { x: 50, y: 340, text: 'Summe 83 30 3340,00€' },
    { x: 50, y: 280, text: 'Zahlbar innerhalb von 30 Tagen.' }
  ], [
    { x: 50, y: 780, text: 'Nicht umsatzsteuerpflichtig nach §19 1 UstG.' }
  ]],

  // Junico income with 19 % VAT and a decimal-hours line item.
  'junico-income-vat.pdf': [[
    { x: 430, y: 780, text: 'Honorarnote' },
    { x: 250, y: 700, text: 'Leistungsempfänger:in' },
    { x: 250, y: 660, text: 'Musterfirma Solutions GmbH' },
    { x: 250, y: 640, text: 'Musterstraße 1' },
    { x: 250, y: 620, text: '12345 Musterstadt' },
    { x: 250, y: 600, text: 'Deutschland' },
    { x: 460, y: 660, text: 'DE123456789' },
    { x: 50, y: 560, text: 'Rechnungsnummer JU-2600000001' },
    { x: 50, y: 540, text: 'Leistungszeitraum Januar 2027 , 01.02.2027' },
    { x: 100, y: 320, text: 'Musterprojekt' },
    { x: 430, y: 320, text: '690,00 €' },
    { x: 100, y: 300, text: '11,5 Stunden × 60,00 €' },
    { x: 50, y: 260, text: 'Netto 690,00 €' },
    { x: 50, y: 240, text: '19 % USt. 131,10 €' },
    { x: 50, y: 220, text: 'Brutto 821,10 €' },
    { x: 50, y: 180, text: 'Zahlbar innerhalb von 30 Tagen (bis zum 03.03.2027).' }
  ]],

  // Junico income exempt from VAT, totals under the single Gesamt line.
  'junico-income-exempt.pdf': [[
    { x: 430, y: 780, text: 'Honorarnote' },
    { x: 250, y: 700, text: 'Leistungsempfänger:in' },
    { x: 250, y: 660, text: 'Muster-Tech GmbH' },
    { x: 250, y: 640, text: 'Musterweg 12' },
    { x: 250, y: 620, text: '12345 Musterstadt' },
    { x: 250, y: 600, text: 'Deutschland' },
    { x: 50, y: 560, text: 'Rechnungsnummer JU-2600000002' },
    { x: 50, y: 540, text: 'Leistungszeitraum Januar 2027 , 01.02.2027' },
    { x: 100, y: 320, text: 'Workshops' },
    { x: 430, y: 320, text: '560,00 €' },
    { x: 100, y: 300, text: '14 Stunden × 40,00 €' },
    { x: 50, y: 260, text: 'Steuerfreie Unterrichtsleistung gemäß § 4 Nr. 21 UStG.' },
    { x: 430, y: 260, text: 'Gesamt 560,00 €' },
    { x: 50, y: 180, text: 'Zahlbar innerhalb von 14 Tagen (bis zum 15.02.2027).' }
  ]],

  // Junico Community Fee linked to the exempt income invoice.
  'junico-fee.pdf': [[
    { x: 430, y: 780, text: 'Community Fee' },
    { x: 50, y: 700, text: 'Rechnungsnummer 2711000001' },
    { x: 50, y: 680, text: 'Community Fee zur Rechnung JU-2600000002' },
    { x: 50, y: 650, text: 'Leistungszeitraum Januar 2027 , 01.02.2027' },
    { x: 50, y: 300, text: '560,00 € × 10 % Community Fee' },
    { x: 50, y: 260, text: 'Netto 56,00 €' },
    { x: 50, y: 240, text: '19 % USt. 10,64 €' },
    { x: 50, y: 220, text: 'Brutto 66,64 €' }
  ]]
}

mkdirSync(outDir, { recursive: true })
for (const [name, pages] of Object.entries(fixtures)) {
  writeFileSync(join(outDir, name), buildPdf(pages))
  console.log(`wrote ${name}`)
}
