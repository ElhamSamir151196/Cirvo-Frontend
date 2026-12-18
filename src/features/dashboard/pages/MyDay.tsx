import { useTranslation } from 'react-i18next'
import { Link } from 'react-router'
import { Alert } from '@/components/ui/Alert'
import { Avatar } from '@/components/ui/Avatar'
import { Badge } from '@/components/ui/Badge'
import { Spinner } from '@/components/ui/Spinner'
import { StatCard } from '@/features/attendance/components/StatCard'
import { useAuthStore } from '@/features/auth/store/authStore'
import { errorMessage } from '@/features/auth/utils/serverErrors'
import { useOrganizationToday } from '@/features/schedules/hooks'
import { formatDay } from '@/features/schedules/utils/dates'
import { hours } from '@/features/reports/utils/periods'
import { useMyDay } from '../api/dashboardApi'
import { NextSessionCard } from '../components/NextSessionCard'
import { Panel } from '../components/Panel'
import { TodaySessions } from '../components/TodaySessions'
import type { FollowUp } from '../types'
import { firstName, partOfDay } from '../utils'

/** Mentor and student home: their next session, today and this month; mentors also see their students. */
export function MyDay() {
  const { t, i18n } = useTranslation('dashboard')
  const language = i18n.resolvedLanguage ?? 'en'
  const { timezone } = useOrganizationToday()
  const name = firstName(useAuthStore((state) => state.user?.name ?? ''))
  const day = useMyDay()
  const data = day.data

  const followUpLine = (item: FollowUp) => {
    if (item.reason === 'late_repeatedly') return t('followUp.late', { count: item.count ?? 0 })
    if (item.reason === 'below_minimum') return t('followUp.below', { rate: item.rate ?? 0 })

    return t('followUp.review', { date: item.date ? formatDay(item.date, language, { month: 'short', day: 'numeric' }) : '' })
  }

  if (day.isPending) {
    return (
      <div className="flex justify-center p-10">
        <Spinner className="size-6 text-brand-600" />
      </div>
    )
  }
  if (day.error || !data) return <Alert>{errorMessage(day.error, '')}</Alert>

  const students = data.students
  const month = data.month
  const rate = month.attendance_rate
  const subtitle = students
    ? t('subtitle.mentor', { count: data.sessions_today.length, students: students.expected })
    : data.next_session?.hosts.length
      ? t('subtitle.student', { names: data.next_session.hosts.join(', ') })
      : t('subtitle.plain')

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-2xl font-bold">{t(`greeting.${partOfDay(timezone)}`, { name })}</h1>
        <p className="mt-1 text-sm text-slate-500">{subtitle}</p>
      </div>

      {data.next_session ? (
        <NextSessionCard session={data.next_session} today={data.today} mentor={!!students} />
      ) : (
        <section className="rounded-2xl border border-dashed border-slate-300 bg-white p-6 text-center text-sm text-slate-500">{t('next.none')}</section>
      )}

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        {students ? (
          <>
            <StatCard dark label={t('cards.studentsNow')} value={students.present_now} hint={t('cards.ofExpected', { count: students.expected })} />
            <StatCard label={t('cards.lateToday')} value={students.late_today} hint={t('cards.afterGrace')} />
            <StatCard label={t('cards.myMonth')} value={rate == null ? '—' : `${rate}%`} hint={t('cards.minimum', { percent: month.minimum_attendance_percent })} />
          </>
        ) : (
          <>
            <StatCard
              dark
              label={t('cards.myRate')}
              value={rate == null ? '—' : `${rate}%`}
              hint={rate == null ? t('cards.noSessionsYet') : t(rate >= month.minimum_attendance_percent ? 'cards.aboveMinimum' : 'cards.belowMinimum', { percent: month.minimum_attendance_percent })}
            />
            <StatCard label={t('cards.timesLate')} value={month.late} hint={t('cards.thisMonth')} />
            <StatCard label={t('cards.connected')} value={hours(month.connected_minutes)} hint={t('cards.ofScheduled', { hours: hours(month.scheduled_minutes) })} />
          </>
        )}
        <StatCard label={t('cards.sessionsLeft')} value={data.sessions_left_this_week} hint={t('cards.thisWeek')} />
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        <TodaySessions sessions={data.sessions_today} title={students ? t('today.title') : t('today.mine')} note={students ? undefined : t('today.note')} />

        {students && (
          <Panel
            title={t('followUp.title')}
            action={
              <Link to="/app/students-attendance" className="text-xs font-medium text-brand-700 hover:underline">
                {t('followUp.viewAll')}
              </Link>
            }
          >
            {students.follow_up.length === 0 ? (
              <p className="py-6 text-center text-sm text-slate-500">{t('followUp.none')}</p>
            ) : (
              <ul className="space-y-3">
                {students.follow_up.map((item) => (
                  <li key={`${item.member.id}-${item.reason}-${item.date ?? ''}`} className="flex items-center justify-between gap-3 text-sm" data-testid="follow-up">
                    <span className="flex min-w-0 items-center gap-2">
                      <Avatar name={item.member.name} />
                      <span className="min-w-0">
                        <span className="block truncate font-medium">{item.member.name}</span>
                        <span className="block truncate text-xs text-slate-500">{followUpLine(item)}</span>
                      </span>
                    </span>
                    <Badge tone={item.reason === 'under_review' ? 'info' : item.reason === 'below_minimum' ? 'danger' : 'warning'}>{t(`followUp.badge.${item.reason}`)}</Badge>
                  </li>
                ))}
              </ul>
            )}
          </Panel>
        )}
      </div>
    </div>
  )
}
