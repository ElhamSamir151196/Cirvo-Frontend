import { useTranslation } from 'react-i18next'
import { Badge, type BadgeTone } from '@/components/ui/Badge'
import type { ScheduledSession, SessionPhase } from '../types'
import { formatDay, formatTime } from '../utils/dates'

const phaseTone: Record<SessionPhase, BadgeTone> = { done: 'success', live: 'info', upcoming: 'brand', cancelled: 'danger' }

export function PhaseBadge({ session, today }: { session: ScheduledSession; today: string }) {
  const { t } = useTranslation('schedules')
  const phase = session.phase === 'upcoming' && session.date === today ? 'today' : session.phase

  return <Badge tone={phase === 'today' ? 'info' : phaseTone[session.phase]}>{t(`phase.${phase}`)}</Badge>
}

/** Read-only facts of one session: when, where, who and the policy that applies to it. */
export function SessionDetails({ session, today }: { session: ScheduledSession; today: string }) {
  const { t, i18n } = useTranslation('schedules')
  const language = i18n.resolvedLanguage ?? 'en'

  const rows: [string, string][] = [
    [t('details.when'), `${formatDay(session.date, language, { weekday: 'long', day: 'numeric', month: 'long' })} · ${formatTime(session.start_time, language)} – ${formatTime(session.end_time, language)}`],
    [t('details.timezone'), session.policy.timezone],
    [t('details.room'), session.room?.name ?? t('details.noRoom')],
    [t('details.grace'), t('details.minutes', { count: session.policy.grace_minutes })],
    [t('details.minimum'), `${session.policy.minimum_attendance_percent}%`],
    [t('details.breaks'), t('details.minutes', { count: session.policy.break_minutes })],
  ]
  if (session.members_count !== undefined) {
    rows.push([t('details.expected'), t('details.people', { count: session.members_count })])
  }
  if (session.excused_count) rows.push([t('details.excused'), t('details.people', { count: session.excused_count })])

  return (
    <div className="space-y-3">
      <div className="flex items-center gap-2">
        <PhaseBadge session={session} today={today} />
        {session.excused && <Badge tone="warning">{t('calendar.excused')}</Badge>}
      </div>
      <dl className="divide-y divide-slate-100 rounded-lg border border-slate-200 text-sm">
        {rows.map(([label, value]) => (
          <div key={label} className="flex justify-between gap-4 px-3 py-2">
            <dt className="text-slate-500">{label}</dt>
            <dd className="text-end font-medium text-slate-800">{value}</dd>
          </div>
        ))}
      </dl>
      {session.cancel_reason && <p className="text-sm text-slate-500">{t('details.reason', { reason: session.cancel_reason })}</p>}
    </div>
  )
}
