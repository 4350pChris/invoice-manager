import { clientDocumentSchema, clientSchema } from '#shared/schemas/clients'
import { defineModel } from '#server/database/model'

export const clients = defineModel({ collection: 'clients', schema: clientSchema, documentSchema: clientDocumentSchema })
