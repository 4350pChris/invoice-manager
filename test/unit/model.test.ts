import { beforeEach, describe, expect, it, vi } from 'vitest'
import { z } from 'zod'
import { defineModel } from '../../server/database/model'

const { getDatabase } = vi.hoisted(() => ({
  getDatabase: vi.fn()
}))

vi.mock('../../server/database/client', () => ({ getDatabase }))

describe('database models', () => {
  beforeEach(() => {
    vi.clearAllMocks()
  })

  it('includes the id in returned documents', async () => {
    const storedDocument = { _id: 'client-1', name: 'Acme' }
    const collection = {
      find: vi.fn(() => ({ toArray: vi.fn().mockResolvedValue([storedDocument]) })),
      findOne: vi.fn().mockResolvedValue(storedDocument),
      insertOne: vi.fn().mockResolvedValue({}),
      replaceOne: vi.fn().mockResolvedValue({})
    }
    getDatabase.mockResolvedValue({
      collection: vi.fn().mockReturnValue(collection)
    })

    const schema = z.object({ name: z.string() })
    const model = defineModel({
      collection: 'clients',
      schema,
      documentSchema: schema.extend({ _id: z.string() })
    })

    expect(await model.all()).toEqual([storedDocument])
    expect(await model.findById('client-1')).toEqual(storedDocument)
    expect(await model.saveById('client-2', { name: 'Acme' })).toEqual({
      _id: 'client-2',
      name: 'Acme'
    })

    const created = await model.create({ name: 'New client' })

    expect(created).toMatchObject({ name: 'New client' })
    expect(created._id).toBeTypeOf('string')
    expect(collection.insertOne).toHaveBeenCalledWith(created)
  })
})
