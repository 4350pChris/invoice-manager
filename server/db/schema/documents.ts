import { blob, integer, sqliteTable, text } from 'drizzle-orm/sqlite-core'

export const documents = sqliteTable('documents', {
  id: integer().primaryKey({ autoIncrement: true }),
  filename: text().notNull(),
  data: blob({ mode: 'buffer' }).notNull()
})
