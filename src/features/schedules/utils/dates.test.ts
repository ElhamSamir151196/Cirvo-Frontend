import { describe, expect, it } from 'vitest'
import { addDays, cityOf, dayOfWeek, minutesOf, todayIn, weekDays, weekStart } from './dates'

describe('calendar dates', () => {
  it('starts weeks on Saturday', () => {
    expect(weekStart('2026-11-28')).toBe('2026-11-28') // Saturday
    expect(weekStart('2026-12-04')).toBe('2026-11-28') // Friday
    expect(weekStart('2026-12-05')).toBe('2026-12-05')
    expect(weekDays('2026-11-28')).toEqual(['2026-11-28', '2026-11-29', '2026-11-30', '2026-12-01', '2026-12-02', '2026-12-03', '2026-12-04'])
  })

  it('does day math without timezone shifts', () => {
    expect(addDays('2027-03-27', 1)).toBe('2027-03-28')
    expect(addDays('2026-12-31', 1)).toBe('2027-01-01')
    expect(dayOfWeek('2027-03-28')).toBe(0)
    expect(minutesOf('13:30')).toBe(810)
  })

  it('reads today in the organization timezone', () => {
    // 23:30 UTC on 18 Dec is already 19 Dec in Cairo.
    expect(todayIn('Africa/Cairo', new Date('2026-12-18T23:30:00Z'))).toBe('2026-12-19')
    expect(todayIn('UTC', new Date('2026-12-18T23:30:00Z'))).toBe('2026-12-18')
    expect(cityOf('America/New_York')).toBe('New York')
  })
})
