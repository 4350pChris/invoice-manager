import { describe, expect, it } from 'vitest'
import { getMonthBounds } from '../../server/integrations/solidtime/month'

describe('Solidtime billing months', () => {
  it('uses Berlin month boundaries across the daylight saving change', () => {
    const { start, end } = getMonthBounds(2026, 10)

    expect(start.toISOString()).toBe('2026-09-30T22:00:00.000Z')
    expect(end.toISOString()).toBe('2026-10-31T23:00:00.000Z')
  })
})
