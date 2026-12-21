import type { SolidtimeProject, SolidtimeTask, SolidtimeTimeEntry } from '#server/integrations/solidtime/schemas'

export function groupProjectRows(entries: SolidtimeTimeEntry[], projects: SolidtimeProject[], tasks: SolidtimeTask[]) {
  const projectsById = new Map(projects.map(project => [project.id, project]))
  const tasksById = new Map(tasks.map(task => [task.id, task]))

  return Array.from(Map.groupBy(entries, entry => entry.project_id), ([projectId, projectEntries]) => {
    const project = projectId ? projectsById.get(projectId) : undefined
    if (!project) {
      throw new Error(`Missing Solidtime project: ${projectId}`)
    }

    const activities = new Map<string, number>()
    for (const entry of projectEntries) {
      const task = entry.task_id ? tasksById.get(entry.task_id) : undefined
      if (entry.task_id && !task) {
        throw new Error(`Missing Solidtime task: ${entry.task_id}`)
      }

      const description = (task?.name ?? entry.description)?.trim()
      if (description) {
        activities.set(description, (activities.get(description) ?? 0) + entry.duration)
      }
    }

    const durationSeconds = projectEntries.reduce((total, entry) => total + entry.duration, 0)

    const sourceActivities = Array.from(activities, ([name, durationSeconds]) => ({ name, durationSeconds }))
      .sort((a, b) => b.durationSeconds - a.durationSeconds)

    return {
      projectId: project.id,
      projectName: project.name,
      durationSeconds,
      durationMinutes: Math.round(durationSeconds / 60),
      sourceActivities,
      description: sourceActivities.map(activity => activity.name).join(', ')
    }
  })
}
