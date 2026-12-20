import { z } from 'zod'

export const solidtimeProjectsResponseSchema = z.object({
  data: z.array(z.object({
    id: z.uuid(),
    name: z.string(),
    client_id: z.uuid().nullable(),
    is_archived: z.boolean(),
    is_billable: z.boolean()
  })),
  meta: z.object({
    current_page: z.int().positive(),
    last_page: z.int().positive()
  })
})
