import { Buffer } from 'node:buffer'
import { generateKeyPairSync, verify } from 'node:crypto'
import { describe, expect, it } from 'vitest'
import { createApiJwt } from '../../server/integrations/enablebanking/signing'

const APP_ID = 'app-1234'

function decodeJwt(token: string) {
  const [rawHeader, rawPayload, rawSignature] = token.split('.')
  if (!rawHeader || !rawPayload || !rawSignature) {
    throw new Error('JWT does not have three parts')
  }
  return {
    header: JSON.parse(Buffer.from(rawHeader, 'base64url').toString()) as Record<string, unknown>,
    payload: JSON.parse(Buffer.from(rawPayload, 'base64url').toString()) as Record<string, number | string>,
    signature: Buffer.from(rawSignature, 'base64url'),
    signingInput: `${rawHeader}.${rawPayload}`
  }
}

const rsa = generateKeyPairSync('rsa', { modulusLength: 2048 })
const ed25519 = generateKeyPairSync('ed25519')

describe('createApiJwt', () => {
  it('signs with RS256 for RSA keys', () => {
    const token = createApiJwt(APP_ID, rsa.privateKey.export({ type: 'pkcs8', format: 'pem' }).toString())
    const { header, payload, signature, signingInput } = decodeJwt(token)

    expect(header).toEqual({ typ: 'JWT', alg: 'RS256', kid: APP_ID })
    expect(payload.iss).toBe('enablebanking.com')
    expect(payload.aud).toBe('api.enablebanking.com')
    expect(payload.exp as number - payload.iat as number).toBe(3600)
    expect(Math.abs(payload.iat as number - Date.now() / 1000)).toBeLessThan(5)
    expect(verify('sha256', Buffer.from(signingInput), rsa.publicKey, signature)).toBe(true)
  })

  it('signs with EdDSA for Ed25519 keys', () => {
    const token = createApiJwt(APP_ID, ed25519.privateKey.export({ type: 'pkcs8', format: 'pem' }).toString())
    const { header, signature, signingInput } = decodeJwt(token)

    expect(header).toEqual({ typ: 'JWT', alg: 'EdDSA', kid: APP_ID })
    expect(verify(null, Buffer.from(signingInput), ed25519.publicKey, signature)).toBe(true)
  })

  it('accepts PEM strings with escaped newlines', () => {
    const escapedPem = rsa.privateKey.export({ type: 'pkcs8', format: 'pem' }).toString().replaceAll('\n', '\\n')

    const token = createApiJwt(APP_ID, escapedPem)
    const { signature, signingInput } = decodeJwt(token)

    expect(verify('sha256', Buffer.from(signingInput), rsa.publicKey, signature)).toBe(true)
  })
})
