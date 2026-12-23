import type { db } from '@nuxthub/db'
import { documents } from '#server/db/schema/documents'

export function storeDocument(database: Pick<typeof db, 'insert'>, filename: string, data: Buffer) {
  return database.insert(documents).values({ filename, data }).returning({ id: documents.id }).get()
}
