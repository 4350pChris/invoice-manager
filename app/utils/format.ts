const currency = new Intl.NumberFormat('en-US', { style: 'currency', currency: 'EUR' })

export function formatAmount(cents: number) {
  return currency.format(cents / 100)
}

export function formatMonthYear({ month, year }: { month: number, year: number }) {
  return new Date(year, month - 1).toLocaleDateString('en-US', { month: 'long', year: 'numeric' })
}

export function formatCategory(category: string) {
  return category.replaceAll('_', ' ').replace(/^\w/, letter => letter.toUpperCase())
}
