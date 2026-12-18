import { describe, expect, it } from 'vitest'
import { addMonths, connectedShare, formatDuration, formatMonth, monthGrid } from './format'

describe('attendance format helpers', () => {
  it('formats durations in hours and minutes', () => {
    expect(formatDuration(0)).toBe('0m')
    expect(formatDuration(45)).toBe('45m')
    expect(formatDuration(120)).toBe('2h')
    expect(formatDuration(232)).toBe('3h 52m')
  })

  it('caps the connected share at 100 %', () => {
    expect(connectedShare(120, 240)).toBe(50)
    expect(connectedShare(300, 240)).toBe(100)
    expect(connectedShare(10, 0)).toBe(0)
  })

  it('moves between months across years', () => {
    expect(addMonths('2026-12', 1)).toBe('2027-01')
    expect(addMonths('2027-01', -1)).toBe('2026-12')
    expect(formatMonth('2026-12', 'en')).toBe('December 2026')
  })

  it('lays a month out in weeks starting on Saturday', () => {
    const weeks = monthGrid('2026-12')

    // 1 December 2026 is a Tuesday: Sat, Sun, Mon are empty.
    expect(weeks[0]).toEqual([null, null, null, '2026-12-01', '2026-12-02', '2026-12-03', '2026-12-04'])
    expect(weeks.at(-1)).toEqual(['2026-12-26', '2026-12-27', '2026-12-28', '2026-12-29', '2026-12-30', '2026-12-31', null])
    expect(weeks.flat().filter(Boolean)).toHaveLength(31)
  })
})
