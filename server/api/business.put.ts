import { db } from '@nuxthub/db'
import { business, businessSchema } from '#shared/schemas/business'

export default defineEventHandler(async (event) => {
  const settings = await readValidatedBody(event, businessSchema.parse)

  const saved = await db.insert(business).values(settings)
    .onConflictDoUpdate({ target: business.id, set: settings })
    .returning().get()

  return { settings: saved }
})
