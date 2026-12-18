import { useTranslation } from 'react-i18next'
import { Badge, type BadgeTone } from '@/components/ui/Badge'
import { formatTime } from '@/features/schedules/utils/dates'
import type { ScheduledSession } from '@/features/schedules/types'
import { Panel } from './Panel'

const tone: Record<ScheduledSession['phase'], BadgeTone> = { done: 'success', live: 'info', upcoming: 'brand', cancelled: 'danger' }

/** "Today's sessions" / "My schedule today", in time order with their phase. */
export function TodaySessions({ sessions, title, note }: { sessions: ScheduledSession[]; title: string; note?: string }) {
  const { t, i18n } = useTranslation('dashboard')
  const language = i18n.resolvedLanguage ?? 'en'
  const nextId = sessions.find((session) => session.phase === 'upcoming')?.id

  return (
    <Panel title={title}>
      {sessions.length === 0 ? (
        <p className="py-6 text-center text-sm text-slate-500">{t('today.none')}</p>
      ) : (
        <ul className="divide-y divide-slate-100">
          {sessions.map((session) => (
            <li key={session.id} className="flex items-center justify-between gap-3 py-3" data-testid="today-session">
              <div>
                <p className="font-medium">{session.title}</p>
                <p className="text-xs text-slate-500">
                  {formatTime(session.start_time, language)} – {formatTime(session.end_time, language)}
                  {session.room && ` · ${session.room.name}`}
                </p>
              </div>
              <Badge tone={session.excused ? 'neutral' : tone[session.phase]}>
                {session.excused ? t('today.excused') : session.id === nextId ? t('today.next') : t(`today.phase.${session.phase}`)}
              </Badge>
            </li>
          ))}
        </ul>
      )}
      {note && <p className="mt-3 rounded-lg bg-slate-50 p-3 text-xs text-slate-600">{note}</p>}
    </Panel>
  )
}
