import { db } from '@nuxthub/db'
import { business } from '#shared/schemas/business'

export default defineEventHandler(async () => ({
  settings: await db.select().from(business).get() ?? null
}))
