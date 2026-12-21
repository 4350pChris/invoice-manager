import { db } from '@nuxthub/db'
import { business } from '#server/db/schema/business'

export default defineEventHandler(async () => ({
  settings: await db.select().from(business).get() ?? null
}))
