import { z } from 'zod'
import { ignoreCredit } from '#server/modules/banking/matching'

const ignoreSchema = z.object({ externalId: z.string().min(1) })

export default defineEventHandler(async (event) => {
  const { externalId } = await readValidatedBody(event, ignoreSchema.parse)
  await ignoreCredit(externalId)
  return { ok: true }
})
