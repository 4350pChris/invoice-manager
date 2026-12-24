import { getExpenses } from '#server/modules/expenses/queries'

export default defineEventHandler(() => getExpenses())
