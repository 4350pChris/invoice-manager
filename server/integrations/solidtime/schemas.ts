import { z } from 'zod'

export const solidtimeClientSchema = z.object({
  id: z.uuid(),
  name: z.string(),
  is_archived: z.boolean()
})

export type SolidtimeClient = z.infer<typeof solidtimeClientSchema>

export const solidtimeClientsResponseSchema = z.object({
  data: z.array(solidtimeClientSchema),
  meta: z.object({
    current_page: z.int().positive(),
    last_page: z.int().positive()
  })
})

export const solidtimeProjectSchema = z.object({
  id: z.uuid(),
  name: z.string(),
  client_id: z.uuid().nullable(),
  is_archived: z.boolean(),
  is_billable: z.boolean()
})

export type SolidtimeProject = z.infer<typeof solidtimeProjectSchema>

export const solidtimeProjectsResponseSchema = z.object({
  data: z.array(solidtimeProjectSchema),
  meta: z.object({
    current_page: z.int().positive(),
    last_page: z.int().positive()
  })
})

export const solidtimeTaskSchema = z.object({
  id: z.uuid(),
  name: z.string(),
  project_id: z.uuid()
})

export type SolidtimeTask = z.infer<typeof solidtimeTaskSchema>

export const solidtimeTasksResponseSchema = z.object({
  data: z.array(solidtimeTaskSchema),
  meta: z.object({
    current_page: z.int().positive(),
    last_page: z.int().positive()
  })
})

export const solidtimeTimeEntrySchema = z.object({
  id: z.uuid(),
  start: z.iso.datetime(),
  end: z.iso.datetime().nullable(),
  duration: z.int().nonnegative(),
  description: z.string().nullable(),
  task_id: z.uuid().nullable(),
  project_id: z.uuid().nullable(),
  billable: z.boolean()
})

export type SolidtimeTimeEntry = z.infer<typeof solidtimeTimeEntrySchema>

export const solidtimeTimeEntriesResponseSchema = z.object({
  data: z.array(solidtimeTimeEntrySchema),
  meta: z.object({
    total: z.int().nonnegative()
  })
})

export const solidtimeReportResponseSchema = z.object({
  download_url: z.httpUrl()
})
