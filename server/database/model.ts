import type { z } from 'zod'
import { getDatabase } from './client'

export function defineModel<Schema extends z.ZodObject>({ collection, schema }: {
  collection: string
  schema: Schema
}) {
  async function getCollection() {
    const database = await getDatabase()
    return database.collection<{ _id: string }>(collection)
  }

  return {
    async findById(id: string) {
      const documents = await getCollection()
      const document = await documents.findOne({ _id: id })

      return document ? schema.parse(document) : null
    },

    async saveById(id: string, value: z.input<Schema>) {
      const document = schema.parse(value)
      const documents = await getCollection()

      await documents.replaceOne({ _id: id }, document, { upsert: true })

      return document
    }
  }
}
