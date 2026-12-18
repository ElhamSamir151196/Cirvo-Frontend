import type { AttendanceRecord } from '../types'

/** The columns of the design's "CSV ready" dialog, plus the session (one member can have several). */
export const CSV_COLUMNS = ['member', 'team', 'session', 'scheduled_start', 'first_join', 'counted_lateness_min', 'connected_min', 'disconnects', 'status'] as const

const cell = (value: string | number | null | undefined) => {
  const text = value === null || value === undefined ? '' : String(value)

  // Quote anything a spreadsheet could misread; neutralize formulas (CSV injection).
  const safe = /^[=+\-@\t\r]/.test(text) ? `'${text}` : text

  return /[",\n\r]/.test(safe) || safe !== text ? `"${safe.replace(/"/g, '""')}"` : safe
}

/** CSV of the rows the user can see, in the organization's local times. */
export const toCsv = (records: AttendanceRecord[]) =>
  [
    CSV_COLUMNS.join(','),
    ...records.map((record) =>
      [
        record.member.name,
        record.member.team?.name,
        record.session.title,
        record.session.start_time,
        record.first_join,
        record.counted_lateness_minutes,
        record.connected_minutes,
        record.disconnects,
        record.status,
      ]
        .map(cell)
        .join(','),
    ),
  ].join('\n')
