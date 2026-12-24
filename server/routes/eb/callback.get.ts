import { completeBankConnection, failBankConnection } from '#server/modules/banking/connection'

// Enable Banking redirects here after the user consents at the bank. The
// whitelisted redirect URI is <origin>/eb/callback.
export default defineEventHandler(async (event) => {
  const query = getQuery(event)
  const state = typeof query.state === 'string' ? query.state : ''

  const settingsUrl = (params: string) => sendRedirect(event, `/settings?${params}`)

  if (!state) {
    return settingsUrl('bankError=' + encodeURIComponent('Bank callback was missing its state parameter'))
  }

  if (typeof query.error === 'string' && query.error) {
    const description = typeof query.error_description === 'string' && query.error_description
      ? query.error_description
      : 'Consent was not granted'
    await failBankConnection(state, description)
    return settingsUrl('bankError=' + encodeURIComponent(description))
  }

  const code = typeof query.code === 'string' ? query.code : ''
  if (!code) {
    await failBankConnection(state, 'Bank callback was missing its authorization code')
    return settingsUrl('bankError=' + encodeURIComponent('Bank callback was missing its authorization code'))
  }

  try {
    await completeBankConnection(state, code)
    return settingsUrl('bankConnected=1')
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Connecting the bank failed'
    await failBankConnection(state, message)
    return settingsUrl('bankError=' + encodeURIComponent(message))
  }
})
