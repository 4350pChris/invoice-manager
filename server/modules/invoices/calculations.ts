import Decimal from 'decimal.js'
import type { ProjectRow } from '#shared/schemas/invoices'

export function calculateInvoice(rows: Omit<ProjectRow, 'netAmountCents'>[], hourlyRateCents: number, vatRateBasisPoints: number) {
  const calculatedRows = rows.map(row => ({
    ...row,
    netAmountCents: new Decimal(row.durationMinutes).times(hourlyRateCents).div(60).toDecimalPlaces(0, Decimal.ROUND_HALF_UP).toNumber()
  }))

  const netAmount = calculatedRows.reduce((total, row) => total.plus(row.netAmountCents), new Decimal(0))
  const vatAmount = netAmount.times(vatRateBasisPoints).div(10000).toDecimalPlaces(0, Decimal.ROUND_HALF_UP)

  return {
    rows: calculatedRows,
    hourlyRateCents,
    vatRateBasisPoints,
    netAmountCents: netAmount.toNumber(),
    vatAmountCents: vatAmount.toNumber(),
    grossAmountCents: netAmount.plus(vatAmount).toNumber()
  }
}
