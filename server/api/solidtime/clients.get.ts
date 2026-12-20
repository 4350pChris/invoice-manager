import { getSolidtimeClients } from '#server/integrations/solidtime/client'

export default defineEventHandler(() => getSolidtimeClients())
