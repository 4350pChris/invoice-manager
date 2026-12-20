import { clients } from '#server/modules/settings/models'

export default defineEventHandler(() => clients.all())
