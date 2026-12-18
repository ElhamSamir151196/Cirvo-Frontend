import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Alert } from '@/components/ui/Alert'
import { Button } from '@/components/ui/Button'
import { Modal } from '@/components/ui/Modal'
import { Spinner } from '@/components/ui/Spinner'
import { errorMessage } from '@/features/auth/utils/serverErrors'
import { useCurrentMembership } from '@/features/organization/hooks/useCurrentMembership'
import { cn } from '@/lib/utils/cn'
import { useMySessions } from '../api/schedulesApi'
import { PhaseBadge, SessionDetails } from '../components/SessionDetails'
import { WeekCalendar } from '../components/WeekCalendar'
import { sessionColors } from '../components/sessionColors'
import { useOrganizationToday, useWeek } from '../hooks'
import type { ScheduledSession } from '../types'
import { cityOf, formatDay, formatTime } from '../utils/dates'

/**
 * "My sessions" (mentor: a list of the sessions they host) and "My schedule" (student: their week
 * as a calendar). Both read the signed-in member's own sessions only.
 */
export function MySchedulePage() {
  const { t } = useTranslation('schedules')
  const { can } = useCurrentMembership()
  const { timezone, today } = useOrganizationToday()
  const host = can('attendance.view_students')
  const week = useWeek(today)
  const sessions = useMySessions(week.start, week.end)
  const [selected, setSelected] = useState<ScheduledSession | null>(null)

  const tabs = host ? ([0, 1, -1] as const) : ([0, 1] as const)
  const tabLabel = (offset: number) => (offset === 0 ? t('week.thisWeek') : offset === 1 ? t('week.nextWeek') : t('week.past'))

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold">{host ? t('mine.hostTitle') : t('mine.title')}</h1>
          <p className="mt-1 text-sm text-slate-500">{host ? t('mine.hostSubtitle') : t('mine.subtitle', { city: cityOf(timezone) })}</p>
        </div>
        <div role="tablist" aria-label={t('mine.weeks')} className="flex rounded-lg border border-slate-200 bg-white p-1">
          {tabs.map((offset) => (
            <button
              key={offset}
              role="tab"
              type="button"
              aria-selected={week.offset === offset}
              onClick={() => week.setOffset(offset)}
              className={cn('rounded-md px-3 py-1 text-xs transition', week.offset === offset ? 'bg-slate-100 font-semibold text-slate-900' : 'text-slate-500 hover:text-slate-800')}
            >
              {tabLabel(offset)}
            </button>
          ))}
        </div>
      </div>

      {sessions.error && <Alert>{errorMessage(sessions.error, '')}</Alert>}
      {sessions.isPending && (
        <div className="flex justify-center py-16">
          <Spinner className="size-6 text-brand-600" />
        </div>
      )}

      {sessions.data &&
        (host ? (
          <SessionList sessions={sessions.data.sessions} today={today} onSelect={setSelected} />
        ) : (
          <WeekCalendar days={week.days} today={today} sessions={sessions.data.sessions} holidays={sessions.data.holidays} onSelect={setSelected} />
        ))}

      {selected && (
        <Modal open onClose={() => setSelected(null)} title={selected.title}>
          <SessionDetails session={selected} today={today} />
        </Modal>
      )}
    </div>
  )
}

/** Mentor's list: one row per session with its status and the action that fits it. */
function SessionList({ sessions, today, onSelect }: { sessions: ScheduledSession[]; today: string; onSelect: (session: ScheduledSession) => void }) {
  const { t, i18n } = useTranslation('schedules')
  const language = i18n.resolvedLanguage ?? 'en'

  if (sessions.length === 0) {
    return <p className="rounded-2xl border border-slate-200 bg-white p-10 text-center text-sm text-slate-500">{t('mine.empty')}</p>
  }

  return (
    <ul className="space-y-3 rounded-2xl border border-slate-200 bg-white p-3">
      {sessions.map((session) => {
        const now = session.phase === 'live' || (session.phase === 'upcoming' && session.date === today)

        return (
          <li key={session.id} className="flex flex-wrap items-center gap-4 rounded-xl border border-slate-200 px-4 py-3">
            <span className="w-16 text-sm text-slate-500">{formatDay(session.date, language)}</span>
            <span className={cn('h-9 w-1 rounded-full', sessionColors[session.color].bar)} aria-hidden />
            <div className="min-w-0">
              <p className={cn('text-sm font-semibold', session.status === 'cancelled' && 'line-through')}>{session.title}</p>
              <p className="text-xs text-slate-500">
                {formatTime(session.start_time, language)} – {formatTime(session.end_time, language)}
                {session.room && `, ${session.room.name}`}
              </p>
            </div>
            <span className="text-xs text-slate-500">{t('mine.expected', { count: session.members_count ?? 0 })}</span>
            <div className="ms-auto flex items-center gap-3">
              <PhaseBadge session={session} today={today} />
              {now && session.status !== 'cancelled' ? (
                <Button className="h-8 px-4 text-xs" disabled title={t('mine.joinSoon')}>
                  {t('mine.join')}
                </Button>
              ) : (
                <Button variant="outline" className="h-8 px-3 text-xs" onClick={() => onSelect(session)}>
                  {t('mine.details')}
                </Button>
              )}
            </div>
          </li>
        )
      })}
    </ul>
  )
}
