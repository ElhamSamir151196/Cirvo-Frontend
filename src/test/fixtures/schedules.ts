import type { Schedule, ScheduledSession } from '@/features/schedules/types'
import { ADMIN_PERMISSIONS } from './members'

export const SCHEDULE_ADMIN_PERMISSIONS = [...ADMIN_PERMISSIONS, 'schedules.manage']

/** Tuesday 1 December 2026, 10:00 in Cairo: the week shown is Sat 28 Nov → Fri 4 Dec. */
export const TEST_NOW = new Date('2026-12-01T08:00:00Z')

export const sessionFixture = (overrides: Partial<ScheduledSession> = {}): ScheduledSession => ({
  id: '01980000-0000-7000-8000-0000000000s1',
  schedule_id: '01980000-0000-7000-8000-0000000000c1',
  title: 'Frontend cohort',
  color: 'purple',
  date: '2026-11-28',
  start_time: '09:00',
  end_time: '13:00',
  starts_at: '2026-11-28T07:00:00Z',
  ends_at: '2026-11-28T11:00:00Z',
  status: 'scheduled',
  phase: 'done',
  cancel_reason: null,
  policy: { timezone: 'Africa/Cairo', start_time: '09:00', end_time: '13:00', grace_minutes: 10, minimum_attendance_percent: 80, break_minutes: 0 },
  room: { id: 'r1', name: 'Studio A', slug: 'studio-a' },
  members_count: 8,
  excused_count: 0,
  ...overrides,
})

export const scheduleFixture = (overrides: Partial<Schedule> = {}): Schedule => ({
  id: '01980000-0000-7000-8000-0000000000c1',
  title: 'Frontend cohort',
  color: 'purple',
  kind: 'recurring',
  room: null,
  timezone: 'Africa/Cairo',
  days: [6, 0],
  start_time: '09:00',
  end_time: '13:00',
  starts_on: '2026-11-01',
  ends_on: null,
  grace_minutes: 10,
  minimum_attendance_percent: 80,
  break_minutes: 0,
  participants: { users: [{ id: 'u-omar', name: 'Omar Haddad' }], teams: [] },
  ...overrides,
})
