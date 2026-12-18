import { describe, expect, it } from 'vitest'
import { niceMax, barPath } from '../components/chartScale'
import { hours, shiftPeriod, windowLabel } from './periods'

describe('report periods', () => {
  it('moves a day, a week or a month at a time', () => {
    expect(shiftPeriod('daily', '2026-12-01', -1)).toBe('2026-11-30')
    expect(shiftPeriod('weekly', '2026-12-01', 1)).toBe('2026-12-08')
    expect(shiftPeriod('monthly', '2026-12-31', 1)).toBe('2027-01-01')
    expect(shiftPeriod('monthly', '2026-03-31', -1)).toBe('2026-02-01')
  })

  it('labels windows', () => {
    expect(windowLabel('weekly', '2026-11-28', '2026-12-04', 'en')).toBe('Nov 28 – Dec 4, 2026')
    expect(windowLabel('monthly', '2026-12-01', '2026-12-31', 'en')).toBe('December 2026')
    expect(windowLabel('daily', '2026-12-01', '2026-12-01', 'en')).toBe('Tue, Dec 1, 2026')
    expect(hours(4559)).toBe('76h')
  })

  it('rounds chart axes up to a nice number and draws rounded bars on the baseline', () => {
    expect(niceMax(0)).toBe(1)
    expect(niceMax(23)).toBe(25)
    expect(niceMax(76)).toBe(100)
    expect(niceMax(130)).toBe(200)
    expect(barPath(0, 10, 10, 0)).toBe('')
    expect(barPath(0, 10, 10, 20)).toBe('M0,30V14Q0,10 4,10H6Q10,10 10,14V30Z')
  })
})
