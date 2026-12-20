import { closeDatabase } from '#server/database/client'

export default defineNitroPlugin((nitroApp) => {
  nitroApp.hooks.hookOnce('close', closeDatabase)
})
