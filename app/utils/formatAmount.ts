const currency = new Intl.NumberFormat('en-US', { style: 'currency', currency: 'EUR' })

export function formatAmount(cents: number) {
  return currency.format(cents / 100)
}
