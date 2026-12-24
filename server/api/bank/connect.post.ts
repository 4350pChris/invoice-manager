import { z } from 'zod'
import { startBankConnection } from '#server/modules/banking/connection'

const connectSchema = z.object({
  name: z.string().min(1),
  country: z.string().length(2)
})

export default defineEventHandler(async (event) => {
  const aspsp = await readValidatedBody(event, connectSchema.parse)
  const origin = getRequestURL(event).origin
  const { url } = await startBankConnection(aspsp, origin)
  return { url }
})
