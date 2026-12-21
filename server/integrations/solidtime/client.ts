import { TZDate } from '@date-fns/tz'
import { up } from 'up-fetch'
import { type SolidtimeClient, solidtimeClientsResponseSchema, type SolidtimeProject, solidtimeProjectsResponseSchema, solidtimeReportResponseSchema, type SolidtimeTask, solidtimeTasksResponseSchema, type SolidtimeTimeEntry, solidtimeTimeEntriesResponseSchema } from './schemas'

function createSolidtimeClient() {
  const { baseUrl, apiToken, organizationId } = useRuntimeConfig().solidtime

  if (!baseUrl || !apiToken || !organizationId) {
    throw new Error('Solidtime API configuration is incomplete')
  }

  return up(fetch, () => ({
    baseUrl: `${baseUrl.replace(/\/$/, '')}/v1/organizations/${encodeURIComponent(organizationId)}`,
    headers: {
      Authorization: `Bearer ${apiToken}`,
      Accept: 'application/json'
    },
    redirect: 'error'
  }))
}

export async function getSolidtimeClients(): Promise<SolidtimeClient[]> {
  const solidtime = createSolidtimeClient()
  const getPage = (page: number) => solidtime('/clients', {
    params: { page },
    schema: solidtimeClientsResponseSchema
  })

  const firstPage = await getPage(1)
  const remainingPages = await Promise.all(Array.from({ length: firstPage.meta.last_page - 1 }, (_, index) => getPage(index + 2)))

  return [firstPage, ...remainingPages].flatMap(page => page.data)
}

export async function getSolidtimeProjects(): Promise<SolidtimeProject[]> {
  const solidtime = createSolidtimeClient()
  const getPage = (page: number) => solidtime('/projects', {
    params: { page },
    schema: solidtimeProjectsResponseSchema
  })

  const firstPage = await getPage(1)
  const remainingPages = await Promise.all(Array.from({ length: firstPage.meta.last_page - 1 }, (_, index) => getPage(index + 2)))

  return [firstPage, ...remainingPages].flatMap(page => page.data)
}

export async function getSolidtimeTasks(): Promise<SolidtimeTask[]> {
  const solidtime = createSolidtimeClient()
  const getPage = (page: number) => solidtime('/tasks', {
    params: { page },
    schema: solidtimeTasksResponseSchema
  })

  const firstPage = await getPage(1)
  const remainingPages = await Promise.all(Array.from({ length: firstPage.meta.last_page - 1 }, (_, index) => getPage(index + 2)))

  return [firstPage, ...remainingPages].flatMap(page => page.data)
}

async function getSolidtimeTimeEntriesPage(clientId: string, start: string, end: string, limit: number, offset: number) {
  const solidtime = createSolidtimeClient()

  return solidtime('/time-entries', {
    params: {
      'client_ids[]': clientId,
      'billable': true,
      'active': false,
      start,
      end,
      limit,
      offset
    },
    schema: solidtimeTimeEntriesResponseSchema
  })
}

export async function getSolidtimeDetailedReport(clientId: string, year: number, month: number) {
  const { startFilter: start, endFilter: end } = getMonthFilters(year, month)
  const solidtime = createSolidtimeClient()
  const { download_url: downloadUrl } = await solidtime('/time-entries/export', {
    params: {
      'client_ids[]': clientId,
      'billable': true,
      'active': false,
      'start': start,
      'end': end,
      'format': 'pdf'
    },
    schema: solidtimeReportResponseSchema
  })

  const response = await fetch(downloadUrl, { redirect: 'error', signal: AbortSignal.timeout(60000) })
  if (!response.ok) {
    throw new Error(`Solidtime report download failed (${response.status})`)
  }

  const pdf = Buffer.from(await response.arrayBuffer())
  if (pdf.subarray(0, 5).toString() !== '%PDF-') {
    throw new Error('Solidtime report is not a PDF')
  }

  return pdf
}

function getMonthBounds(year: number, month: number) {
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

export async function getSolidtimeTimeEntries(clientId: string, year: number, month: number, limit = 100): Promise<SolidtimeTimeEntry[]> {
  if (!Number.isInteger(limit) || limit < 1 || limit > 500) {
    throw new Error('Invalid Solidtime page size')
  }

  const { startFilter, endFilter } = getMonthFilters(year, month)

  const firstPage = await getSolidtimeTimeEntriesPage(clientId, startFilter, endFilter, limit, 0)
  const total = firstPage.meta.total
  const remainingPageCount = Math.max(0, Math.ceil(total / limit) - 1)
  const remainingPages = await Promise.all(Array.from({ length: remainingPageCount }, (_, index) =>
    getSolidtimeTimeEntriesPage(clientId, startFilter, endFilter, limit, (index + 1) * limit)
  ))
  const pages = [firstPage, ...remainingPages]
  const timeEntries = pages.flatMap(page => page.data)

  if (pages.some(page => page.meta.total !== total) || timeEntries.length !== total || new Set(timeEntries.map(entry => entry.id)).size !== total) {
    throw new Error('Solidtime returned inconsistent time entries during pagination')
  }

  return timeEntries.filter(entry => entry.billable && entry.end && entry.duration > 0)
}
