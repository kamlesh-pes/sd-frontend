import { describe, expect, it } from 'vitest'
import { formatDate } from '../date'

describe('formatDate', () => {
  it('formats valid dates as dd-mmm-yyyy', () => {
    const localDate = new Date(2026, 9, 1, 12).toISOString()

    expect(formatDate(localDate)).toBe('01-Oct-2026')
  })

  it('returns a placeholder for missing dates and preserves invalid values', () => {
    expect(formatDate()).toBe('-')
    expect(formatDate('not-a-date')).toBe('not-a-date')
  })
})
