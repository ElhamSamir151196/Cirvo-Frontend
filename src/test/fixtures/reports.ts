import type { MyDay } from '@/features/dashboard/types'
import type { AttendanceReport, ReportMetrics } from '@/features/reports/types'
import { sessionFixture } from './schedules'

export const metricsFixture = (overrides: Partial<ReportMetrics> = {}): ReportMetrics => ({
  sessions_scheduled: 3,
  sessions_counted: 3,
  sessions_attended: 3,
  on_time: 2,
  late: 1,
  partial: 0,
  absent: 0,
  excused: 0,
  pending_review: 0,
  attendance_rate: 100,
  punctuality_rate: 66.7,
  average_lateness_minutes: 10,
  scheduled_minutes: 720,
  connected_minutes: 690,
  left_early: 0,
  ...overrides,
})

/** Week of Sat 28 Nov – Fri 4 Dec 2026, two members. */
export const reportFixture = (overrides: Partial<AttendanceReport> = {}): AttendanceReport => ({
  period: 'weekly',
  from: '2026-11-28',
  to: '2026-12-04',
  totals: metricsFixture({ sessions_counted: 6, sessions_attended: 5, on_time: 3, absent: 1, punctuality_rate: 50 }),
  members: [
    { member: { id: 'u1', name: 'Layla Hassan', role: 'student', team: { name: 'Frontend', slug: 'frontend' } }, ...metricsFixture() },
    { member: { id: 'u2', name: 'Karim Adel', role: 'student', team: null }, ...metricsFixture({ on_time: 1, absent: 1, sessions_attended: 2, attendance_rate: 66.7, punctuality_rate: 33.3, left_early: 1, connected_minutes: 400, scheduled_minutes: 720 }) },
  ],
  series: Array.from({ length: 8 }, (_, index) => {
    const day = 28 - (7 - index) * 7
    const from = new Date(Date.UTC(2026, 10, day)).toISOString().slice(0, 10)
    const to = new Date(Date.UTC(2026, 10, day + 6)).toISOString().slice(0, 10)

    return { from, to, scheduled_minutes: 1440, connected_minutes: 1200 + index * 20, punctuality_rate: index === 0 ? null : 60 + index * 3 }
  }),
  ...overrides,
})

export const myDayFixture = (overrides: Partial<MyDay> = {}): MyDay => ({
  today: '2026-12-01',
  next_session: {
    ...sessionFixture({ id: 's-next', date: '2026-12-01', start_time: '10:25', end_time: '14:00', starts_at: '2026-12-01T08:25:00Z', ends_at: '2026-12-01T12:00:00Z', phase: 'upcoming' }),
    hosts: ['Omar Haddad'],
  },
  sessions_today: [sessionFixture({ id: 's-next', date: '2026-12-01', start_time: '10:25', end_time: '14:00', phase: 'upcoming' })],
  month: { ...metricsFixture({ attendance_rate: 92, late: 2, connected_minutes: 4260, scheduled_minutes: 4560 }), minimum_attendance_percent: 80 },
  sessions_left_this_week: 3,
  students: null,
  ...overrides,
})
