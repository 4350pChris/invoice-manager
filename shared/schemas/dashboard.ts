import { z } from 'zod'
import {
  amountCentsSchema,
  billingMonthSchema,
  billingYearSchema,
  clientIdSchema
} from './domain'

export const dashboardQuerySchema = z.object({
  year: z.coerce.number().pipe(billingYearSchema).optional(),
  month: z.coerce.number().pipe(billingMonthSchema).optional(),
  clientId: z.coerce.number().pipe(clientIdSchema).optional()
}).refine(query => query.month === undefined || query.year !== undefined, {
  message: 'Month requires year'
})

const dashboardFiltersSchema = z.object({
  year: billingYearSchema.nullable(),
  month: billingMonthSchema.nullable(),
  clientId: clientIdSchema.nullable()
})

const monthlyTotalsSchema = z.object({
  year: billingYearSchema,
  month: billingMonthSchema,
  revenueNetCents: amountCentsSchema,
  expensesGrossCents: amountCentsSchema
})

const clientRevenueSchema = z.object({
  clientId: clientIdSchema,
  clientName: z.string().nonempty(),
  revenueNetCents: amountCentsSchema
})

export const dashboardResponseSchema = z.object({
  filters: dashboardFiltersSchema,
  totals: z.object({
    revenueNetCents: amountCentsSchema,
    expensesGrossCents: amountCentsSchema,
    cashReceivedCents: amountCentsSchema,
    directCashReceivedCents: amountCentsSchema,
    junicoPayoutCents: amountCentsSchema,
    pendingJunicoPayoutCents: amountCentsSchema,
    pendingJunicoPayoutCount: z.int().nonnegative(),
    outstandingGrossCents: amountCentsSchema,
    outstandingCount: z.int().nonnegative(),
    billableSeconds: z.int().nonnegative(),
    hoursIncomplete: z.boolean()
  }),
  monthly: z.array(monthlyTotalsSchema),
  revenueByClient: z.array(clientRevenueSchema),
  tax: z.object({
    outputVatCents: amountCentsSchema,
    deductibleInputVatCents: amountCentsSchema,
    nonDeductibleInputVatCents: amountCentsSchema,
    pendingInputVatCents: amountCentsSchema,
    pendingFeeCount: z.int().nonnegative()
  })
})

export type DashboardQuery = z.infer<typeof dashboardQuerySchema>
export type DashboardResponse = z.infer<typeof dashboardResponseSchema>
