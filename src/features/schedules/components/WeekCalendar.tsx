import { useTranslation } from 'react-i18next'
import { cn } from '@/lib/utils/cn'
import type { Holiday, ScheduledSession } from '../types'
import { formatDay, formatHour, formatTime, minutesOf } from '../utils/dates'
import { sessionColors } from './sessionColors'

const HOUR_HEIGHT = 48

interface WeekCalendarProps {
  days: string[]
  today: string
  sessions: ScheduledSession[]
  holidays: Holiday[]
  onSelect?: (session: ScheduledSession) => void
}

/** Places overlapping sessions of one day side by side: each gets a lane and the day's lane count. */
function layoutDay(sessions: ScheduledSession[]) {
  const sorted = [...sessions].sort((a, b) => a.start_time.localeCompare(b.start_time) || b.end_time.localeCompare(a.end_time))
  const laneEnds: number[] = []
  const placed = sorted.map((session) => {
    const start = minutesOf(session.start_time)
    let lane = laneEnds.findIndex((end) => end <= start)
    if (lane === -1) lane = laneEnds.length
    laneEnds[lane] = minutesOf(session.end_time)
    return { session, lane }
  })
  return placed.map((item) => ({ ...item, lanes: Math.max(1, laneEnds.length) }))
}

/**
 * Week grid of the Schedules design: hours down, days across (Sat → Fri), colored session blocks,
 * holidays shaded. Times are local to the organization, as sent by the API.
 */
export function WeekCalendar({ days, today, sessions, holidays, onSelect }: WeekCalendarProps) {
  const { t, i18n } = useTranslation('schedules')
  const language = i18n.resolvedLanguage ?? 'en'

  const firstHour = Math.min(9, ...sessions.map((session) => Math.floor(minutesOf(session.start_time) / 60)))
  const lastHour = Math.max(21, ...sessions.map((session) => Math.ceil(minutesOf(session.end_time) / 60)))
  const hours = Array.from({ length: lastHour - firstHour }, (_, index) => firstHour + index)
  const holidayOn = new Map(holidays.map((holiday) => [holiday.date, holiday]))

  return (
    <div className="overflow-x-auto rounded-2xl border border-slate-200 bg-white">
      <div className="grid min-w-[760px] grid-cols-[56px_repeat(7,minmax(0,1fr))]">
        <div className="border-b border-slate-200" />
        {days.map((day) => (
          <div
            key={day}
            className={cn('border-b border-s border-slate-200 py-2 text-center text-sm font-medium', day === today ? 'text-brand-600' : 'text-slate-700')}
          >
            {formatDay(day, language)}
          </div>
        ))}

        <div>
          {hours.map((hour) => (
            <div key={hour} style={{ height: HOUR_HEIGHT }} className="pe-2 pt-1 text-end text-[11px] text-slate-400">
              {formatHour(hour, language)}
            </div>
          ))}
        </div>

        {days.map((day) => {
          const holiday = holidayOn.get(day)
          const blocks = layoutDay(sessions.filter((session) => session.date === day))

          return (
            <div key={day} className={cn('relative border-s border-slate-200', day === today && 'bg-brand-50/40')} style={{ height: hours.length * HOUR_HEIGHT }}>
              {hours.map((hour) => (
                <div key={hour} style={{ top: (hour - firstHour) * HOUR_HEIGHT }} className="absolute inset-x-0 border-t border-slate-100" />
              ))}

              {holiday && (
                <div className="absolute inset-0 flex items-center justify-center bg-slate-100/80 p-2 text-center text-sm text-slate-500">
                  {holiday.name || t('calendar.holiday')}
                </div>
              )}

              {blocks.map(({ session, lane, lanes }) => {
                const top = ((minutesOf(session.start_time) - firstHour * 60) / 60) * HOUR_HEIGHT
                const height = Math.max(22, ((minutesOf(session.end_time) - minutesOf(session.start_time)) / 60) * HOUR_HEIGHT - 4)
                const cancelled = session.status === 'cancelled'
                // Blocks shorter than 75 minutes only have room for the title and the time.
                const compact = minutesOf(session.end_time) - minutesOf(session.start_time) < 75

                return (
                  <button
                    key={session.id}
                    type="button"
                    onClick={() => onSelect?.(session)}
                    disabled={!onSelect}
                    style={{ top: top + 2, height, insetInlineStart: `calc(${(lane / lanes) * 100}% + 4px)`, width: `calc(${100 / lanes}% - 8px)` }}
                    className={cn(
                      'absolute flex flex-col items-start justify-start overflow-hidden rounded-lg px-2 text-start text-xs leading-4 shadow-sm transition enabled:hover:brightness-110',
                      compact ? 'py-1.5' : 'py-2',
                      sessionColors[session.color].block,
                      (cancelled || session.excused) && 'opacity-50',
                    )}
                    aria-label={`${session.title}, ${formatDay(day, language, { weekday: 'long', day: 'numeric', month: 'long' })}, ${formatTime(session.start_time, language)}`}
                  >
                    <span className={cn('block w-full shrink-0 truncate font-semibold', cancelled && 'line-through')}>{session.title}</span>
                    <span className="block w-full shrink-0 truncate opacity-90">
                      {formatTime(session.start_time, language)} – {formatTime(session.end_time, language)}
                      {compact && (cancelled || session.excused) && ` · ${cancelled ? t('calendar.cancelled') : t('calendar.excused')}`}
                    </span>
                    {!compact && (
                      <span className="block w-full shrink-0 truncate opacity-75">
                        {cancelled
                          ? t('calendar.cancelled')
                          : session.excused
                            ? t('calendar.excused')
                            : t('calendar.grace', { count: session.policy.grace_minutes })}
                      </span>
                    )}
                  </button>
                )
              })}
            </div>
          )
        })}
      </div>
    </div>
  )
}
