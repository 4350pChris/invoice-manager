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

  const response = await solidtime('/projects', {
    schema: solidtimeProjectsResponseSchema
  })

  return response.data
}

export async function getSolidtimeTasks(page = 1): Promise<SolidtimeTask[]> {
  const solidtime = createSolidtimeClient()

  const response = await solidtime('/tasks', {
    params: { page },
    schema: solidtimeTasksResponseSchema
  })

  return response.data
}

export async function getSolidtimeTimeEntries(start: string, end: string, limit: number, offset: number): Promise<SolidtimeTimeEntry[]> {
  const { clientId } = useRuntimeConfig().solidtime

  if (!clientId) {
    throw new Error('Solidtime client ID is missing')
  }

  const solidtime = createSolidtimeClient()

  const response = await solidtime('/time-entries', {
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

  return response.data
}

export async function getSolidtimeDetailedReport(start: string, end: string) {
  const { clientId } = useRuntimeConfig().solidtime

  if (!clientId) {
    throw new Error('Solidtime client ID is missing')
  }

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
