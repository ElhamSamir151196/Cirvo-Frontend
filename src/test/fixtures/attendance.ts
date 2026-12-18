import type { AttendanceRecord } from '@/features/attendance/types'

/** Layla at the 6:00 PM "Frontend cohort" session of 1 December 2026 (Cairo), on time. */
export const recordFixture = (overrides: Partial<AttendanceRecord> = {}): AttendanceRecord => ({
  id: '01980000-0000-7000-8000-0000000000a1',
  member: { id: '01980000-0000-7000-8000-0000000000u1', name: 'Layla Mansour', role: 'student', team: { name: 'Frontend', slug: 'frontend' } },
  session: {
    id: '01980000-0000-7000-8000-0000000000s1',
    title: 'Frontend cohort',
    color: 'purple',
    date: '2026-12-01',
    start_time: '18:00',
    end_time: '22:00',
    timezone: 'Africa/Cairo',
    grace_minutes: 10,
    room: null,
  },
  first_join: '18:07',
  first_join_at: '2026-12-01T16:07:00Z',
  last_leave_at: '2026-12-01T20:00:00Z',
  raw_lateness_minutes: 7,
  counted_lateness_minutes: 0,
  scheduled_minutes: 240,
  connected_minutes: 233,
  break_minutes: 0,
  idle_minutes: 0,
  disconnects: 0,
  status: 'on_time',
  review_reason: null,
  adjusted: false,
  final: true,
  pending_request: null,
  ...overrides,
})
