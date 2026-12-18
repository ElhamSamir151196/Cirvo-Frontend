import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Alert } from '@/components/ui/Alert'
import { Spinner } from '@/components/ui/Spinner'
import { errorMessage } from '@/features/auth/utils/serverErrors'
import { useOrganizationToday } from '@/features/schedules/hooks'
import { cityOf, formatDay, formatTime } from '@/features/schedules/utils/dates'
import { useMyAttendance } from '../api/attendanceApi'
import { MonthCalendar } from '../components/MonthCalendar'
import { StatCard } from '../components/StatCard'
import { RecordStatus } from '../components/StatusBadge'
import { addMonths, formatDuration } from '../utils/format'

/** "My attendance" (students and mentors): punctuality, a month calendar and recent sessions. */
export function MyAttendancePage() {
  const { t, i18n } = useTranslation('attendance')
  const language = i18n.resolvedLanguage ?? 'en'
  const { timezone, today } = useOrganizationToday()
  const thisMonth = today.slice(0, 7)
  const [month, setMonth] = useState(thisMonth)
  const attendance = useMyAttendance(month)

  const summary = attendance.data?.summary
  const previous = attendance.data?.previous
  const trend = summary?.punctuality_rate != null && previous?.punctuality_rate != null ? Math.round(summary.punctuality_rate - previous.punctuality_rate) : null

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-2xl font-bold">{t('mine.title')}</h1>
        <p className="mt-1 text-sm text-slate-500">{t('mine.subtitle', { city: cityOf(timezone) })}</p>
      </div>

      {attendance.error && <Alert>{errorMessage(attendance.error, '')}</Alert>}
      {attendance.isPending && (
        <div className="flex justify-center py-16">
          <Spinner className="size-6 text-brand-600" />
        </div>
      )}

      {attendance.data && summary && (
        <>
          <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
            <StatCard
              dark
              label={t('mine.punctuality')}
              value={summary.punctuality_rate != null ? `${Math.round(summary.punctuality_rate)}%` : '—'}
              hint={trend !== null && trend !== 0 ? <span aria-label={t('mine.trend', { count: trend })}>{`${trend > 0 ? '▲' : '▼'} ${Math.abs(trend)}%`}</span> : undefined}
            />
            <StatCard label={t('mine.attended')} value={`${summary.sessions_attended} / ${summary.sessions_counted}`} />
            <StatCard label={t('mine.averageLateness')} value={summary.average_lateness_minutes != null ? t('minutes', { count: Math.round(summary.average_lateness_minutes) }) : '—'} />
            <StatCard label={t('mine.connectedHours')} value={formatDuration(summary.connected_minutes)} />
          </div>

          <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_20rem]">
            <MonthCalendar
              month={month}
              days={attendance.data.days}
              today={today}
              canGoForward={month < thisMonth}
              onMonthChange={(offset) => setMonth((current) => addMonths(current, offset))}
            />

            <section className="rounded-2xl border border-slate-200 bg-white p-4">
              <h2 className="text-sm font-semibold">{t('mine.recent')}</h2>
              {attendance.data.sessions.length === 0 ? (
                <p className="mt-6 text-center text-sm text-slate-500">{t('mine.empty')}</p>
              ) : (
                <ul className="mt-2 divide-y divide-slate-100">
                  {attendance.data.sessions.slice(0, 8).map((record) => (
                    <li key={record.id} className="flex items-center justify-between gap-3 py-3" data-testid="recent-session">
                      <div className="min-w-0">
                        <p className="truncate text-sm font-medium">
                          {record.session.title}, {formatTime(record.session.start_time, language)}
                        </p>
                        <p className="text-xs text-slate-500">{formatDay(record.session.date, language, { month: 'short', day: 'numeric' })}</p>
                      </div>
                      <RecordStatus record={record} />
                    </li>
                  ))}
                </ul>
              )}
            </section>
          </div>
        </>
      )}
    </div>
  )
}
