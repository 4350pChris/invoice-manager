export async function getSolidtimeProjects() {
  const { baseUrl, apiToken, organizationId } = useRuntimeConfig().solidtime

  if (!baseUrl || !apiToken || !organizationId) {
    throw new Error('Solidtime API configuration is incomplete')
  }

  return $fetch<unknown>(`/v1/organizations/${encodeURIComponent(organizationId)}/projects`, {
    baseURL: baseUrl,
    headers: {
      Authorization: `Bearer ${apiToken}`,
      Accept: 'application/json'
    }
  })
}
