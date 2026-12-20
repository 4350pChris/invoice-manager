import { describe, expect, it } from 'vitest'
import { getDurationInPeriod, getMonthBounds } from '../../server/integrations/solidtime/month'

describe('Solidtime billing months', () => {
  it('uses Berlin month boundaries across the daylight saving change', () => {
    const { start, end, lookbackStart } = getMonthBounds(2026, 10)

    expect(start.toISOString()).toBe('2026-09-30T22:00:00.000Z')
    expect(end.toISOString()).toBe('2026-10-31T23:00:00.000Z')
    expect(lookbackStart.toISOString()).toBe('2026-09-29T22:00:00.000Z')
  })

  it('counts only the portion of a time entry within each month', () => {
    const entryStart = '2026-10-31T22:30:00Z'
    const entryEnd = '2026-10-31T23:30:00Z'
    const october = getMonthBounds(2026, 10)
    const november = getMonthBounds(2026, 11)

    expect(getDurationInPeriod(entryStart, entryEnd, october.start, october.end)).toBe(1800)
    expect(getDurationInPeriod(entryStart, entryEnd, november.start, november.end)).toBe(1800)
  })
})
