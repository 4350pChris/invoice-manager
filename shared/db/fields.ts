import type { SQLiteColumnBuilderBase } from 'drizzle-orm/sqlite-core'
import { z } from 'zod'

export function defineFields<const Fields extends Record<string, readonly [column: SQLiteColumnBuilderBase, schema: z.core.$ZodType]>>(fields: Fields) {
  const entries = Object.entries(fields)
  const columns = Object.fromEntries(entries.map(([name, [column]]) => [name, column])) as { [Key in keyof Fields]: Fields[Key][0] }
  const shape = Object.fromEntries(entries.map(([name, [, schema]]) => [name, schema])) as { [Key in keyof Fields]: Fields[Key][1] }

  return { columns, schema: z.object(shape) }
}
