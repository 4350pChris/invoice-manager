import { db } from '@nuxthub/db'
import { clients, clientRecordSchema } from '#shared/schemas/clients'

export default defineEventHandler(async () => {
  const rows = await db.select().from(clients)
  return clientRecordSchema.array().parse(rows)
})
