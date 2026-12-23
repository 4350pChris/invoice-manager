import { afterAll } from 'vitest'
import { createTestDatabase } from './database'

const database = await createTestDatabase()

afterAll(async () => {
  await database.cleanup()
})
