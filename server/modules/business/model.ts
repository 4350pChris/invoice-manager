import { businessDocumentSchema, businessSchema } from '#shared/schemas/business'
import { defineModel } from '#server/database/model'

export const business = defineModel({ collection: 'settings', schema: businessSchema, documentSchema: businessDocumentSchema })
