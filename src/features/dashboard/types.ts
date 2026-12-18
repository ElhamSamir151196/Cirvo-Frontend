import type { AttendanceRecord, StatusCounts } from '@/features/attendance/types'
import type { ReportMetrics } from '@/features/reports/types'
import type { ScheduledSession } from '@/features/schedules/types'

export interface Contact {
  record_id: string
  member: { id: string; name: string; phone: string | null }
  session: string
  counted_lateness_minutes: number
}

export interface AdminOverview {
  date: string
  expected: number
  present: number
  present_now: number | null
  counts: StatusCounts
  previous_counts: StatusCounts
  late: Contact[]
  absent: Contact[]
  needs_review: AttendanceRecord[]
  punctuality: { date: string; on_time: number; late: number; absent: number }[]
  live: { id: string; name: string; role: string | null; team: string | null }[]
  teams: { team: { name: string; slug: string }; punctuality_rate: number | null; attendance_rate: number | null; connected_minutes: number; scheduled_minutes: number }[]
  week: { from: string; to: string }
}

export interface FollowUp {
  member: { id: string; name: string }
  reason: 'late_repeatedly' | 'below_minimum' | 'under_review'
  count?: number
  rate?: number
  date?: string
}

export interface MyDay {
  today: string
  next_session: (ScheduledSession & { hosts: string[] }) | null
  sessions_today: ScheduledSession[]
  month: ReportMetrics & { minimum_attendance_percent: number }
  sessions_left_this_week: number
  students: { expected: number; present_now: number; present: number; late_today: number; follow_up: FollowUp[] } | null
}
