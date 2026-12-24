import { beforeAll, describe, expect, it } from 'vitest'
import { getNextInvoiceSequence, setNextInvoiceSequence } from '../../server/modules/invoices/numbering'
import { approveImport } from '../../server/modules/imports/approval'
import { directPayload, importFile } from './fixtures'
import { seedClient } from './database'

let clientAId: number

beforeAll(async () => {
  clientAId = await seedClient('Example Client A')
})

describe('setNextInvoiceSequence', () => {
  it('stores the next sequence for a year without invoices', async () => {
    expect(await setNextInvoiceSequence(2026, 5)).toEqual({ year: 2026, nextSequence: 5 })
    expect(await getNextInvoiceSequence(2026)).toBe(5)
  })

  it('rejects sequences at or below the highest issued number', async () => {
    await approveImport(importFile, directPayload('3/2024', clientAId))
    await expect(setNextInvoiceSequence(2024, 3)).rejects.toMatchObject({ statusCode: 409 })
    await expect(setNextInvoiceSequence(2024, 1)).rejects.toMatchObject({ statusCode: 409 })
  })

  it('allows jumping ahead of issued numbers', async () => {
    expect(await setNextInvoiceSequence(2024, 10)).toEqual({ year: 2024, nextSequence: 10 })
    expect(await getNextInvoiceSequence(2024)).toBe(10)
  })
})
