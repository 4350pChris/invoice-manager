import { randomUUID } from 'node:crypto'
import type { z } from 'zod'
import { getDatabase } from './client'

export function defineModel<Schema extends z.ZodType<Record<string, unknown>>, DocumentSchema extends z.ZodType<Record<string, unknown>>>({ collection, schema, documentSchema }: {
  collection: string
  schema: Schema
  documentSchema: DocumentSchema
}) {
  async function getCollection() {
    const database = await getDatabase()
    return database.collection<{ _id: string }>(collection)
  }

  return {
    async all() {
      const documents = await getCollection()
      const results = await documents.find().toArray()

      return results.map(document => documentSchema.parse(document))
    },

    async findById(id: string) {
      const documents = await getCollection()
      const document = await documents.findOne({ _id: id })

      return document ? documentSchema.parse(document) : null
    },

    async create(value: z.input<Schema>) {
      const document = {
        ...schema.parse(value),
        _id: randomUUID()
      }
      const parsedDocument = documentSchema.parse(document)
      const documents = await getCollection()

      await documents.insertOne(document)

      return parsedDocument
    },

    async saveById(id: string, value: z.input<Schema>) {
      const document = {
        ...schema.parse(value),
        _id: id
      }
      const parsedDocument = documentSchema.parse(document)
      const documents = await getCollection()

      await documents.replaceOne({ _id: id }, document, { upsert: true })

      return parsedDocument
    }
  }
}
