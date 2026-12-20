import { up } from 'up-fetch'
import { solidtimeProjectsResponseSchema, solidtimeReportResponseSchema, solidtimeTasksResponseSchema, solidtimeTimeEntriesResponseSchema } from './schemas'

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

export async function getSolidtimeProjects() {
  const solidtime = createSolidtimeClient()

  return solidtime('/projects', {
    schema: solidtimeProjectsResponseSchema
  })
}

export async function getSolidtimeTasks(page = 1) {
  const solidtime = createSolidtimeClient()

  return solidtime('/tasks', {
    params: { page },
    schema: solidtimeTasksResponseSchema
  })
}

export async function getSolidtimeTimeEntries(start: string, end: string, limit: number, offset: number) {
  const { clientId } = useRuntimeConfig().solidtime

  if (!clientId) {
    throw new Error('Solidtime client ID is missing')
  }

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
