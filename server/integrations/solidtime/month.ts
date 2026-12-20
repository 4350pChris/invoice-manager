import { TZDate } from '@date-fns/tz'
import { getSolidtimeDetailedReport, getSolidtimeTimeEntries } from './client'

export function getMonthBounds(year: number, month: number) {
  if (!Number.isInteger(year) || year < 1000 || year > 9998 || !Number.isInteger(month) || month < 1 || month > 12) {
    throw new Error('Invalid billing month')
  }

  const start = new TZDate(year, month - 1, 1, 'Europe/Berlin')
  const end = new TZDate(year, month, 1, 'Europe/Berlin')

  return {
    start: new Date(start.getTime()),
    end: new Date(end.getTime())
  }
}

function getMonthFilters(year: number, month: number) {
  const { start, end } = getMonthBounds(year, month)

  return {
    startFilter: start.toISOString().replace('.000Z', 'Z'),
    endFilter: new Date(end.getTime() - 1000).toISOString().replace('.000Z', 'Z')
  }
}

export async function getSolidtimeDetailedReportForMonth(year: number, month: number) {
  const { startFilter, endFilter } = getMonthFilters(year, month)

  return getSolidtimeDetailedReport(startFilter, endFilter)
}

export async function getSolidtimeTimeEntriesForMonth(year: number, month: number, limit = 100) {
  if (!Number.isInteger(limit) || limit < 1 || limit > 500) {
    throw new Error('Invalid Solidtime page size')
  }

  const { startFilter, endFilter } = getMonthFilters(year, month)

  const firstPage = await getSolidtimeTimeEntries(startFilter, endFilter, limit, 0)
  const total = firstPage.meta.total
  const remainingPageCount = Math.max(0, Math.ceil(total / limit) - 1)
  const remainingPages = await Promise.all(Array.from({ length: remainingPageCount }, (_, index) =>
    getSolidtimeTimeEntries(startFilter, endFilter, limit, (index + 1) * limit)
  ))
  const pages = [firstPage, ...remainingPages]
  const timeEntries = pages.flatMap(page => page.data)

  if (pages.some(page => page.meta.total !== total) || timeEntries.length !== total || new Set(timeEntries.map(entry => entry.id)).size !== total) {
    throw new Error('Solidtime returned inconsistent time entries during pagination')
  }

  return timeEntries.filter(entry => entry.billable && entry.end && entry.duration > 0)
}
