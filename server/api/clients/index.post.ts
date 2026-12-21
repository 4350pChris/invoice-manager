import { db } from '@nuxthub/db'
import { clients, clientSchema, clientRecordSchema } from '#shared/schemas/clients'

export default defineEventHandler(async (event) => {
  const settings = await readValidatedBody(event, clientSchema.parse)
  const client = await db.insert(clients).values(settings).returning().get()

  setResponseStatus(event, 201)
  return clientRecordSchema.parse(client)
})
