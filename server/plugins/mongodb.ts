import { closeDatabase } from '../database/client'

export default defineNitroPlugin((nitroApp) => {
  nitroApp.hooks.hookOnce('close', closeDatabase)
})
