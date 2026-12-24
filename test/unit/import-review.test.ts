import { describe, expect, it } from 'vitest'
import type { ClientRecord } from '../../shared/schemas/clients'
import { suggestClient } from '../../app/utils/importReview'

function client(id: number, name: string): ClientRecord {
  return {
    id,
    name,
    address: { street: 'Example Street 1', postalCode: '12345', city: 'Berlin', country: 'Germany' },
    billingSource: 'pdf'
  }
}

const clients = [
  client(1, 'muster-tech'),
  client(2, 'musterfirma'),
  client(3, 'Böhme Systems')
]

describe('import client suggestion', () => {
  it('suggests the client whose words appear in the document name', () => {
    expect(suggestClient('Muster-Tech GmbH', clients)?.id).toBe(1)
    expect(suggestClient('Musterfirma Solutions GmbH', clients)?.id).toBe(2)
  })

  it('matches words ignoring case', () => {
    expect(suggestClient('MUSTER-TECH', clients)?.id).toBe(1)
  })

  it('suggests a client whose longer name contains the document name', () => {
    expect(suggestClient('Böhme', clients)?.id).toBe(3)
  })

  it('gives no suggestion when several clients match', () => {
    const ambiguous = [client(1, 'muster-tech'), client(4, 'muster-tech gmbh')]
    expect(suggestClient('Muster-Tech GmbH', ambiguous)).toBeUndefined()
  })

  it('gives no suggestion without a word overlap', () => {
    expect(suggestClient('Fernweh Reisen AG', clients)).toBeUndefined()
    expect(suggestClient('', clients)).toBeUndefined()
  })
})
