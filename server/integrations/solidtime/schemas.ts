import { z } from 'zod'

export const solidtimeClientsResponseSchema = z.object({
  data: z.array(z.object({
    id: z.uuid(),
    name: z.string(),
    is_archived: z.boolean()
  })),
  meta: z.object({
    current_page: z.int().positive(),
    last_page: z.int().positive()
  })
})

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

export const solidtimeTasksResponseSchema = z.object({
  data: z.array(z.object({
    id: z.uuid(),
    name: z.string(),
    project_id: z.uuid()
  })),
  meta: z.object({
    current_page: z.int().positive(),
    last_page: z.int().positive()
  })
})

export const solidtimeTimeEntriesResponseSchema = z.object({
  data: z.array(z.object({
    id: z.uuid(),
    start: z.iso.datetime(),
    end: z.iso.datetime().nullable(),
    duration: z.int().nonnegative(),
    description: z.string().nullable(),
    task_id: z.uuid().nullable(),
    project_id: z.uuid().nullable(),
    billable: z.boolean()
  })),
  meta: z.object({
    total: z.int().nonnegative()
  })
})

export const solidtimeReportResponseSchema = z.object({
  download_url: z.httpUrl()
})
