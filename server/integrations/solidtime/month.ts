import { TZDate } from '@date-fns/tz'
import { getSolidtimeDetailedReport, getSolidtimeTimeEntries } from './client'

export function getMonthBounds(year: number, month: number) {
  if (!Number.isInteger(year) || year < 1000 || year > 9998 || !Number.isInteger(month) || month < 1 || month > 12) {
    throw new Error('Invalid billing month')
  }

  const start = new TZDate(year, month - 1, 1, 'Europe/Berlin')
  const end = new TZDate(year, month, 1, 'Europe/Berlin')
  const lookbackStart = new TZDate(year, month - 1, 0, 'Europe/Berlin')

  return {
    start: new Date(start.getTime()),
    end: new Date(end.getTime()),
    lookbackStart: new Date(lookbackStart.getTime())
  }
}

export function getDurationInPeriod(entryStart: string, entryEnd: string, start: Date, end: Date) {
  const overlapStart = Math.max(Date.parse(entryStart), start.getTime())
  const overlapEnd = Math.min(Date.parse(entryEnd), end.getTime())

  return Math.max(0, Math.floor((overlapEnd - overlapStart) / 1000))
}

export async function getSolidtimeDetailedReportForMonth(year: number, month: number) {
  const { start, end } = getMonthBounds(year, month)
  const startFilter = start.toISOString().replace('.000Z', 'Z')
  const endFilter = new Date(end.getTime() - 1000).toISOString().replace('.000Z', 'Z')

  return getSolidtimeDetailedReport(startFilter, endFilter)
}

export async function getSolidtimeTimeEntriesForMonth(year: number, month: number, limit = 100) {
  if (!Number.isInteger(limit) || limit < 1 || limit > 500) {
    throw new Error('Invalid Solidtime page size')
  }

  const { start, end, lookbackStart } = getMonthBounds(year, month)
  const startFilter = lookbackStart.toISOString().replace('.000Z', 'Z')
  const endFilter = end.toISOString().replace('.000Z', 'Z')

  // Solidtime filters by entry start time. Include the preceding calendar day.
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

  const entries = []
  for (const entry of timeEntries) {
    if (entry.billable && entry.end) {
      const durationInPeriod = getDurationInPeriod(entry.start, entry.end, start, end)

      if (durationInPeriod > 0) {
        entries.push({ ...entry, durationInPeriod })
      }
    }
  }

  return entries
}
