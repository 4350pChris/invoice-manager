import { z } from 'zod'

export const clientIdSchema = z.int().positive()
export const amountCentsSchema = z.int().nonnegative()
export const vatRateBasisPointsSchema = z.int().min(0).max(10000)
export const feePercentSchema = z.int().nonnegative()
export const paymentPeriodDaysSchema = z.int().nonnegative()
export const billingYearSchema = z.int().min(1000).max(9998)
export const billingMonthSchema = z.int().min(1).max(12)
