import * as pdfjs from 'pdfjs-dist/legacy/build/pdf.mjs'

export interface PdfTextItem {
  x: number
  y: number
  text: string
}

export interface PdfLine {
  y: number
  text: string
}

export interface PdfPageText {
  pageNumber: number
  items: PdfTextItem[]
  lines: PdfLine[]
}

export const LINE_TOLERANCE = 3

function toLines(items: PdfTextItem[]): PdfLine[] {
  const buckets = new Map<number, PdfTextItem[]>()
  for (const item of items) {
    const y = Math.round(item.y / LINE_TOLERANCE) * LINE_TOLERANCE
    const bucket = buckets.get(y) ?? []
    bucket.push(item)
    buckets.set(y, bucket)
  }

  return [...buckets.entries()]
    .sort((a, b) => b[0] - a[0])
    .map(([y, lineItems]) => ({
      y,
      text: lineItems
        .sort((a, b) => a.x - b.x)
        .map(item => item.text)
        .join(' ')
        .replace(/\s+/g, ' ')
        .trim()
    }))
    .filter(line => line.text !== '')
}

export async function extractPdfText(data: Buffer): Promise<PdfPageText[]> {
  const doc = await pdfjs.getDocument({
    data: new Uint8Array(data),
    disableFontFace: true
  }).promise

  const pages: PdfPageText[] = []
  for (let pageNumber = 1; pageNumber <= doc.numPages; pageNumber++) {
    const page = await doc.getPage(pageNumber)
    const content = await page.getTextContent()
    const items: PdfTextItem[] = []
    for (const item of content.items) {
      if (!('str' in item) || item.str.trim() === '') {
        continue
      }
      items.push({ x: item.transform[4], y: item.transform[5], text: item.str })
    }
    pages.push({ pageNumber, items, lines: toLines(items) })
  }

  return pages
}
