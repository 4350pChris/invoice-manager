import { up } from 'up-fetch'
import { solidtimeProjectsResponseSchema } from './schemas'

export async function getSolidtimeProjects() {
  const { baseUrl, apiToken, organizationId } = useRuntimeConfig().solidtime

  if (!baseUrl || !apiToken || !organizationId) {
    throw new Error('Solidtime API configuration is incomplete')
  }

  const solidtime = up(fetch, () => ({
    baseUrl,
    headers: {
      Authorization: `Bearer ${apiToken}`,
      Accept: 'application/json'
    },
    redirect: 'error'
  }))

  return solidtime(`/v1/organizations/${encodeURIComponent(organizationId)}/projects`, {
    schema: solidtimeProjectsResponseSchema
  })
}
