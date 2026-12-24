import { up } from 'up-fetch'
import {
  aspspsResponseSchema,
  authorizeSessionResponseSchema,
  getSessionResponseSchema,
  startAuthorizationResponseSchema,
  successResponseSchema,
  transactionsResponseSchema
} from './schemas'
import { createApiJwt } from './signing'

// Retry only what retries can fix: rate limiting, transient server errors,
// and network failures (no response at all). Responses with 4xx statuses are
// definitive; retrying them would repeat a refused request.
function isRetryable(response: Response | undefined) {
  if (!response) {
    return true
  }
  return response.status === 429 || (response.status >= 500 && response.status <= 599)
}

function createEnableBankingClient() {
  const { appId, privateKey, baseUrl } = useRuntimeConfig().enablebanking

  if (!appId || !privateKey) {
    throw new Error('EnableBanking API configuration is incomplete')
  }

  return up(fetch, () => ({
    baseUrl,
    headers: {
      Authorization: `Bearer ${createApiJwt(appId, privateKey)}`,
      Accept: 'application/json'
    },
    retry: {
      attempts: 3,
      delay: ({ attempt }) => 1000 * 2 ** (attempt - 1),
      when: ({ response }) => isRetryable(response)
    },
    redirect: 'error'
  }))
}

export async function getAspsps(country: string) {
  const client = createEnableBankingClient()
  return client('/aspsps', {
    params: { country },
    schema: aspspsResponseSchema
  })
}

export interface StartAuthorizationInput {
  aspsp: { name: string, country: string }
  state: string
  redirectUrl: string
  validUntil: string
  psuId: string
}

export async function startAuthorization(input: StartAuthorizationInput) {
  const client = createEnableBankingClient()
  return client('/auth', {
    method: 'POST',
    body: {
      access: { valid_until: input.validUntil },
      aspsp: input.aspsp,
      state: input.state,
      redirect_url: input.redirectUrl,
      psu_type: 'personal',
      psu_id: input.psuId
    },
    schema: startAuthorizationResponseSchema
  })
}

export async function createSession(code: string) {
  const client = createEnableBankingClient()
  return client('/sessions', {
    method: 'POST',
    body: { code },
    schema: authorizeSessionResponseSchema
  })
}

export async function getSession(sessionId: string) {
  const client = createEnableBankingClient()
  return client(`/sessions/${sessionId}`, {
    schema: getSessionResponseSchema
  })
}

export async function deleteSession(sessionId: string) {
  const client = createEnableBankingClient()
  return client(`/sessions/${sessionId}`, {
    method: 'DELETE',
    schema: successResponseSchema
  })
}

export async function getTransactions(accountId: string, params: { dateFrom?: string, dateTo?: string, continuationKey?: string } = {}) {
  const client = createEnableBankingClient()
  return client(`/accounts/${accountId}/transactions`, {
    params: {
      ...(params.dateFrom && { date_from: params.dateFrom }),
      ...(params.dateTo && { date_to: params.dateTo }),
      ...(params.continuationKey && { continuation_key: params.continuationKey })
    },
    schema: transactionsResponseSchema
  })
}
