import { useTranslation } from 'react-i18next'
import { Link } from 'react-router'
import { Button } from '@/components/ui/Button'
import { Icon } from '@/components/ui/Icon'
import { formatDay, formatTime } from '@/features/schedules/utils/dates'
import type { MyDay } from '../types'
import { minutesUntil } from '../utils'

/**
 * The hero card of "My day". Joining from here opens the virtual office, which arrives in Phase 8:
 * until then the button is shown disabled with a hint.
 */
export function NextSessionCard({ session, today, mentor }: { session: NonNullable<MyDay['next_session']>; today: string; mentor: boolean }) {
  const { t, i18n } = useTranslation('dashboard')
  const language = i18n.resolvedLanguage ?? 'en'
  const startsIn = minutesUntil(session.starts_at)
  const when =
    startsIn <= 0
      ? t('next.live')
      : session.date !== today
        ? formatDay(session.date, language, { weekday: 'long', month: 'short', day: 'numeric' })
        : startsIn < 60
          ? t('next.inMinutes', { count: startsIn })
          : t('next.inHours', { count: Math.floor(startsIn / 60) })

  return (
    <section className="rounded-2xl bg-linear-to-r from-[#1b1541] via-[#1d2a5c] to-[#0e6b84] p-6 text-white" aria-labelledby="next-session-title">
      <p className="text-xs font-medium tracking-wide text-white/70 uppercase">
        {t('next.title')} · <span className="text-cyan-200">{when}</span>
      </p>
      <h2 id="next-session-title" className="mt-2 text-xl font-bold">
        {session.title}, {formatTime(session.start_time, language)} – {formatTime(session.end_time, language)}
      </h2>
      <p className="mt-1 text-sm text-white/80">
        {[
          session.room?.name,
          mentor ? t('next.expected', { count: session.members_count ?? 0 }) : session.hosts.length ? t('next.with', { names: session.hosts.join(', ') }) : null,
          t('next.grace', { count: session.policy.grace_minutes }),
        ]
          .filter(Boolean)
          .join(' · ')}
      </p>
      <div className="mt-4 flex flex-wrap items-center gap-2">
        <Button className="bg-white text-slate-900 hover:bg-white/90" disabled title={t('next.officeSoon')}>
          <Icon name="enter" className="size-4" />
          {mentor ? t('next.join') : t('next.enter')}
        </Button>
        {mentor && (
          <Link to="/app/students-attendance" className="inline-flex h-10 items-center rounded-lg border border-white/30 px-4 text-sm font-medium hover:bg-white/10">
            {t('next.viewStudents')}
          </Link>
        )}
        <span className="text-xs text-white/60">{t('next.officeSoon')}</span>
      </div>
    </section>
  )
}
