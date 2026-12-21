import { clients } from '#server/modules/clients/model'

export default defineEventHandler(() => clients.all())
