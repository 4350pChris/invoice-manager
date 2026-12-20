import { up } from 'up-fetch'
import { solidtimeProjectsResponseSchema, solidtimeTasksResponseSchema, solidtimeTimeEntriesResponseSchema } from './schemas'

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
