import { db } from '@nuxthub/db'
import { idParamsSchema } from '#server/utils/router-params'
import { clients } from '#server/db/schema/clients'
import { clientSchema, clientRecordSchema } from '#shared/schemas/clients'

export default defineEventHandler(async (event) => {
  const { id } = await getValidatedRouterParams(event, idParamsSchema.parse)
  const settings = await readValidatedBody(event, clientSchema.parse)
  const values = {
    solidtimeClientId: null,
    invoiceRecipientEmail: null,
    hourlyRateCents: null,
    vatRateBasisPoints: null,
    ...settings
  }

  const client = await db.insert(clients).values({ id, ...values })
    .onConflictDoUpdate({ target: clients.id, set: values })
    .returning().get()

  return { settings: clientRecordSchema.parse(client) }
})
