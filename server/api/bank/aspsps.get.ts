import { getAspsps } from '#server/integrations/enablebanking/client'

// Banks available in Germany, where the business bank account lives.
export default defineEventHandler(async () => {
  const { aspsps } = await getAspsps('DE')
  return { aspsps }
})
