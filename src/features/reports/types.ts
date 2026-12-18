export type ReportPeriod = 'daily' | 'weekly' | 'monthly'

/** Numbers of a set of final attendance records (see the API README, "Dashboards & reports"). */
export interface ReportMetrics {
  sessions_scheduled: number
  sessions_counted: number
  sessions_attended: number
  on_time: number
  late: number
  partial: number
  absent: number
  excused: number
  pending_review: number
  attendance_rate: number | null
  punctuality_rate: number | null
  average_lateness_minutes: number | null
  scheduled_minutes: number
  connected_minutes: number
  left_early: number
}

export interface ReportMember extends ReportMetrics {
  member: { id: string; name: string; role: 'admin' | 'mentor' | 'student' | null; team: { name: string; slug: string } | null }
}

export interface ReportBucket {
  from: string
  to: string
  scheduled_minutes: number
  connected_minutes: number
  punctuality_rate: number | null
}

export interface AttendanceReport {
  period: ReportPeriod
  from: string
  to: string
  totals: ReportMetrics
  members: ReportMember[]
  series: ReportBucket[]
}

export interface ReportFilters {
  team: string
  role: string
}

export interface ReportSchedule {
  id: string
  frequency: ReportPeriod
  recipients: string[]
  team: string | null
  next_run_at: string
  last_sent_at: string | null
}

export interface ReportDelivery {
  id: string
  schedule_id: string | null
  from: string
  to: string
  recipients: string[]
  status: 'sent' | 'failed'
  error: string | null
  created_at: string
}
