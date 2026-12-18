export type AttendanceStatus = 'scheduled' | 'on_time' | 'late' | 'absent' | 'partial' | 'excused' | 'pending_review'

/** Statuses an admin can set by hand. */
export const ADJUSTABLE_STATUSES = ['on_time', 'late', 'absent', 'partial', 'excused'] as const satisfies readonly AttendanceStatus[]

export interface PendingRequest {
  id: string
  requested_status: AttendanceStatus | null
  reason: string
  requested_by: string | null
  created_at: string
}

export interface Adjustment {
  id: string
  reason: string
  before: Record<string, string | number | null>
  after: Record<string, string | number | null>
  actor: string | null
  created_at: string
}

/** One member at one session. Local times are "HH:MM" in the session's timezone; durations are minutes. */
export interface AttendanceRecord {
  id: string
  member: { id: string; name: string; role?: 'admin' | 'mentor' | 'student' | null; team?: { name: string; slug: string } | null }
  session: {
    id: string
    title: string
    color: string
    date: string
    start_time: string
    end_time: string
    timezone: string
    grace_minutes: number
    room: string | null
  }
  first_join: string | null
  first_join_at: string | null
  last_leave_at: string | null
  raw_lateness_minutes: number
  counted_lateness_minutes: number
  scheduled_minutes: number
  connected_minutes: number
  break_minutes: number
  idle_minutes: number
  disconnects: number
  status: AttendanceStatus
  review_reason: 'repeated_disconnects' | 'correction_requested' | null
  adjusted: boolean
  final: boolean
  /** Minutes between the last presence and the scheduled end (0 if stayed). */
  left_early_minutes?: number
  /** End of the verification window (UTC); after it an absence is final. */
  verification_ends_at?: string
  pending_request?: PendingRequest | null
  adjustments?: Adjustment[]
}

export type StatusCounts = Record<AttendanceStatus, number>

export interface DayFilters {
  team: string
  role: string
  status: string
}

export interface StudentCounts {
  expected: number
  present: number
  late: number
  absent: number
  average_connected_minutes: number | null
}

export interface AttendanceSummary {
  sessions_counted: number
  sessions_attended: number
  punctuality_rate: number | null
  average_lateness_minutes: number | null
  connected_minutes: number
}

export interface MyAttendance {
  month: string
  summary: AttendanceSummary
  days: { date: string; status: AttendanceStatus }[]
  sessions: AttendanceRecord[]
  previous: AttendanceSummary
}

export interface CorrectionRequestItem extends PendingRequest {
  record: AttendanceRecord
}

export interface AdjustForm {
  reason: string
  status?: AttendanceStatus
  first_join?: string | null
  connected_minutes?: number
}
