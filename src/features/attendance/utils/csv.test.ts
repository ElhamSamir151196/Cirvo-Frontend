import { describe, expect, it } from 'vitest'
import { recordFixture } from '@/test/fixtures/attendance'
import { toCsv } from './csv'

describe('toCsv', () => {
  it('writes the visible rows with local times and minutes', () => {
    const csv = toCsv([
      recordFixture(),
      recordFixture({ member: { id: 'u2', name: 'Karim, Jr.', team: null }, first_join: null, connected_minutes: 0, status: 'absent' }),
    ])

    expect(csv.split('\n')).toEqual([
      'member,team,session,scheduled_start,first_join,counted_lateness_min,connected_min,disconnects,status',
      'Layla Mansour,Frontend,Frontend cohort,18:00,18:07,0,233,0,on_time',
      '"Karim, Jr.",,Frontend cohort,18:00,,0,0,0,absent',
    ])
  })

  it('neutralizes values a spreadsheet would run as formulas', () => {
    const csv = toCsv([recordFixture({ member: { id: 'u3', name: '=HYPERLINK("x")' } })])

    expect(csv.split('\n')[1]!.startsWith(`"'=HYPERLINK(""x"")"`)).toBe(true)
  })
})
