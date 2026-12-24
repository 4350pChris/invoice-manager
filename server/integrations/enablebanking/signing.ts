import { createPrivateKey, sign } from 'node:crypto'

function base64url(input: Buffer | string) {
  return Buffer.from(input).toString('base64url')
}

// Enable Banking expects a JWT signed with the application's private key in
// the Authorization header. Older applications registered RSA keys (RS256);
// newer ones get Ed25519 keys (EdDSA). The key type selects the algorithm.
export function createApiJwt(applicationId: string, privateKeyPem: string) {
  const normalizedPem = privateKeyPem.replaceAll('\\n', '\n')
  const key = createPrivateKey(normalizedPem)
  const algorithm = key.asymmetricKeyType === 'ed25519' ? 'EdDSA' : 'RS256'

  const iat = Math.floor(Date.now() / 1000)
  // Maximum accepted TTL is 24 hours; one hour keeps signing predictable.
  const claims = {
    iss: 'enablebanking.com',
    aud: 'api.enablebanking.com',
    iat,
    exp: iat + 3600
  }
  const header = { typ: 'JWT', alg: algorithm, kid: applicationId }
  const signingInput = `${base64url(JSON.stringify(header))}.${base64url(JSON.stringify(claims))}`
  const data = Buffer.from(signingInput)
  const signature = algorithm === 'EdDSA'
    ? sign(null, data, key)
    : sign('sha256', data, key)

  return `${signingInput}.${signature.toString('base64url')}`
}
