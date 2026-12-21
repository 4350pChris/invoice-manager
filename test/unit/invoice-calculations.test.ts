import { describe, expect, it } from 'vitest'
import { calculateInvoice } from '../../server/modules/invoices/calculations'

const rows = [
  { projectName: 'Backend', durationSeconds: 72954, durationMinutes: 1216 },
  { projectName: 'Frontend', durationSeconds: 10200, durationMinutes: 170 },
  { projectName: 'Code Supervision', durationSeconds: 126900, durationMinutes: 2115 },
  { projectName: 'Dev Ops', durationSeconds: 37200, durationMinutes: 620 }
].map(row => ({ ...row, projectId: row.projectName, sourceActivities: [], description: '' }))

describe('invoice calculations', () => {
  it('calculates the October reference invoice with the agreed rounding rules', () => {
    const invoice = calculateInvoice(rows, 4000, 1900)

    expect(invoice.rows.map(row => row.netAmountCents)).toEqual([81067, 11333, 141000, 41333])
    expect(invoice.netAmountCents).toBe(250695)
    expect(invoice.vatAmountCents).toBe(47632)
    expect(invoice.grossAmountCents).toBe(298327)
  })

  it('supports a zero VAT rate', () => {
    const invoice = calculateInvoice(rows, 4000, 0)

    expect(invoice.vatAmountCents).toBe(0)
    expect(invoice.grossAmountCents).toBe(invoice.netAmountCents)
  })
})
