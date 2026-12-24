import { CalendarDate } from '@internationalized/date'
import { describe, expect, it } from 'vitest'
import { previousBillingPeriod } from '../../shared/utils/billingPeriod'

describe('previousBillingPeriod', () => {
  it('calculates the previous calendar month', () => {
    expect(previousBillingPeriod(new CalendarDate(2026, 12, 15))).toEqual({ year: 2026, month: 11 })
  })

  it('rolls over from January to December of the previous year', () => {
    expect(previousBillingPeriod(new CalendarDate(2026, 1, 1))).toEqual({ year: 2025, month: 12 })
  })
})
