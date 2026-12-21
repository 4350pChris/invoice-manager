import type { SolidtimeProject, SolidtimeTask, SolidtimeTimeEntry } from '#server/integrations/solidtime/schemas'

export function groupProjectRows(entries: SolidtimeTimeEntry[], projects: SolidtimeProject[], tasks: SolidtimeTask[]) {
  const projectsById = new Map(projects.map(project => [project.id, project]))
  const tasksById = new Map(tasks.map(task => [task.id, task]))

  return Array.from(Map.groupBy(entries, entry => entry.project_id), ([projectId, projectEntries]) => {
    const project = projectId ? projectsById.get(projectId) : undefined
    if (!project) {
      throw new Error(`Missing Solidtime project: ${projectId}`)
    }

    const timeEntries = projectEntries.map((entry) => {
      if (!entry.end) {
        throw new Error(`Incomplete Solidtime time entry: ${entry.id}`)
      }

      const task = entry.task_id ? tasksById.get(entry.task_id) : undefined
      if (entry.task_id && !task) {
        throw new Error(`Missing Solidtime task: ${entry.task_id}`)
      }

      return {
        id: entry.id,
        start: entry.start,
        end: entry.end,
        durationSeconds: entry.duration,
        taskId: entry.task_id,
        taskName: task?.name ?? null,
        description: entry.description
      }
    })

    const activities = new Map<string, number>()
    for (const entry of timeEntries) {
      const description = (entry.taskName ?? entry.description)?.trim()
      if (description) {
        activities.set(description, (activities.get(description) ?? 0) + entry.durationSeconds)
      }
    }

    const durationSeconds = timeEntries.reduce((total, entry) => total + entry.durationSeconds, 0)

    const description = Array.from(activities)
      .sort((a, b) => b[1] - a[1])
      .map(([name]) => name)
      .join(', ')

    return {
      projectId: project.id,
      projectName: project.name,
      durationSeconds,
      durationMinutes: Math.round(durationSeconds / 60),
      timeEntries,
      description
    }
  })
}
