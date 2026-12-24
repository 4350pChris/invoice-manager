import { today, type CalendarDate } from '@internationalized/date'

export function previousBillingPeriod(reference: CalendarDate = today('Europe/Berlin')) {
  const previous = reference.subtract({ months: 1 })
  return { year: previous.year, month: previous.month }
}
