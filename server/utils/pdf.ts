import type { H3Event } from 'h3'

export function sendPdf(event: H3Event, document: { filename: string, data: Buffer }) {
  setHeader(event, 'Content-Type', 'application/pdf')
  setHeader(event, 'Content-Disposition', `inline; filename*=UTF-8''${encodeURIComponent(document.filename)}`)
  return document.data
}
