export type ScheduleColor = 'purple' | 'blue' | 'teal' | 'pink' | 'amber' | 'green'
export type ScheduleKind = 'recurring' | 'one_off'
export type SessionPhase = 'done' | 'live' | 'upcoming' | 'cancelled'
export type Audience = 'everyone' | 'mentors' | 'students'
export type AbsenceType = 'leave' | 'sick' | 'absence'

export interface SessionPolicy {
  timezone: string
  start_time: string
  end_time: string
  grace_minutes: number
  minimum_attendance_percent: number
  break_minutes: number
}

export interface RoomRef {
  id: string
  name: string
  slug: string
}

/** One calendar block. `date`/`start_time`/`end_time` are local to `policy.timezone`; `starts_at`/`ends_at` are UTC. */
export interface ScheduledSession {
  id: string
  schedule_id: string
  title: string
  color: ScheduleColor
  date: string
  start_time: string
  end_time: string
  starts_at: string
  ends_at: string
  status: 'scheduled' | 'cancelled'
  phase: SessionPhase
  cancel_reason: string | null
  policy: SessionPolicy
  room: RoomRef | null
  members_count?: number
  excused_count?: number
  /** Only in "my sessions": the signed-in member has an approved absence. */
  excused?: boolean
}

export interface Holiday {
  id: string
  date: string
  name: string
}

export interface Schedule {
  id: string
  title: string
  color: ScheduleColor
  kind: ScheduleKind
  room: RoomRef | null
  timezone: string
  /** 0 = Sunday … 6 = Saturday. */
  days: number[] | null
  start_time: string
  end_time: string
  starts_on: string
  ends_on: string | null
  grace_minutes: number
  minimum_attendance_percent: number
  break_minutes: number
  participants: {
    users: { id: string; name: string }[]
    teams: { id: string; name: string; slug: string }[]
  }
}

export interface ScheduleForm {
  title: string
  color: ScheduleColor
  kind: ScheduleKind
  timezone: string
  days?: number[]
  start_time: string
  end_time: string
  starts_on?: string
  grace_minutes: number
  minimum_attendance_percent: number
  break_minutes: number
  user_ids: string[]
  team_ids: string[]
}

export interface Absence {
  id: string
  user: { id: string; name: string }
  type: AbsenceType
  starts_on: string
  ends_on: string
  reason: string | null
  approved_by?: string | null
}

export interface Calendar {
  sessions: ScheduledSession[]
  holidays: Holiday[]
}
