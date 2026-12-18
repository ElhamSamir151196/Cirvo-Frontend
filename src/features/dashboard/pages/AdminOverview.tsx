import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Link } from 'react-router'
import { Alert } from '@/components/ui/Alert'
import { Avatar } from '@/components/ui/Avatar'
import { Input } from '@/components/ui/Input'
import { Spinner } from '@/components/ui/Spinner'
import { RecordStatus } from '@/features/attendance/components/StatusBadge'
import { StatCard } from '@/features/attendance/components/StatCard'
import { statusStyles } from '@/features/attendance/components/statusStyles'
import { formatDuration } from '@/features/attendance/utils/format'
import type { AttendanceRecord } from '@/features/attendance/types'
import { useAuthStore } from '@/features/auth/store/authStore'
import { errorMessage } from '@/features/auth/utils/serverErrors'
import { useTeams } from '@/features/members/api/membersApi'
import { useCurrentMembership } from '@/features/organization/hooks/useCurrentMembership'
import { StackedBarChart } from '@/features/reports/components/Charts'
import { SERIES_COLORS } from '@/features/reports/components/chartScale'
import { useOrganizationToday } from '@/features/schedules/hooks'
import { addDays, formatDay } from '@/features/schedules/utils/dates'
import { cn } from '@/lib/utils/cn'
import { useAdminOverview } from '../api/dashboardApi'
import { Panel, Trend } from '../components/Panel'
import type { Contact } from '../types'
import { firstName, partOfDay } from '../utils'

/** Why a record is on the review list, in one line. */
function useReviewLine() {
  const { t, i18n } = useTranslation('dashboard')
  const language = i18n.resolvedLanguage ?? 'en'

  return (record: AttendanceRecord) => {
    if (record.pending_request) return t('review.requested', { minutes: record.counted_lateness_minutes })
    if (record.status === 'pending_review') return t('review.disconnects', { count: record.disconnects, connected: formatDuration(record.connected_minutes) })
    if (record.status === 'partial') return t('review.leftEarly', { duration: formatDuration(record.left_early_minutes ?? 0) })
    if (record.status === 'absent' && !record.final) {
      const ends = record.verification_ends_at
      return ends ? t('review.noJoinUntil', { time: new Intl.DateTimeFormat(language, { hour: 'numeric', minute: '2-digit', timeZone: record.session.timezone }).format(new Date(ends)) }) : t('review.noJoin')
    }

    return t('review.absent')
  }
}

function ContactList({ title, items, empty, dot }: { title: string; items: Contact[]; empty: string; dot: string }) {
  const { t } = useTranslation('dashboard')

  return (
    <div>
      <h3 className="mb-2 flex items-center gap-1.5 text-xs font-semibold text-slate-600">
        <span className={cn('size-2 rounded-full', dot)} aria-hidden="true" />
        {title} · {items.length}
      </h3>
      {items.length === 0 ? (
        <p className="text-xs text-slate-500">{empty}</p>
      ) : (
        <ul className="space-y-2">
          {items.map((item) => (
            <li key={item.record_id} className="flex items-center justify-between gap-3 text-sm">
              <span className="flex min-w-0 items-center gap-2">
                <Avatar name={item.member.name} />
                <span className="min-w-0">
                  <span className="block truncate font-medium">{item.member.name}</span>
                  <span className="block truncate text-xs text-slate-500">
                    {item.session}
                    {item.counted_lateness_minutes > 0 && ` · ${t('lateBy', { count: item.counted_lateness_minutes })}`}
                  </span>
                </span>
              </span>
              {item.member.phone && (
                <a href={`tel:${item.member.phone}`} className="shrink-0 text-xs text-brand-700 hover:underline" dir="ltr">
                  {item.member.phone}
                </a>
              )}
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}

/** Admin home ("Overview"): today at a glance, who to contact and what needs a decision. */
export function AdminOverview() {
  const { t, i18n } = useTranslation('dashboard')
  const language = i18n.resolvedLanguage ?? 'en'
  const { can } = useCurrentMembership()
  const { timezone, today } = useOrganizationToday()
  const [date, setDate] = useState(today)
  const [team, setTeam] = useState('')
  const overview = useAdminOverview(date, team)
  const teams = useTeams(can('members.view'))
  const reviewLine = useReviewLine()
  const data = overview.data
  const name = firstName(useAuthStore((state) => state.user?.name ?? ''))

  const dayOptions = [
    { key: 'today', value: today },
    { key: 'yesterday', value: addDays(today, -1) },
  ]

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold">{t(`greeting.${partOfDay(timezone)}`, { name })}</h1>
          <p className="mt-1 text-sm text-slate-500">
            {formatDay(date, language, { weekday: 'long', month: 'long', day: 'numeric', year: 'numeric' })}
            {data && ` · ${t(date === today ? 'expectedToday' : 'expectedOn', { count: data.expected })}`}
          </p>
        </div>
        {!!teams.data?.length && (
          <div role="tablist" aria-label={t('teamFilter')} className="flex flex-wrap rounded-lg border border-slate-200 bg-white p-0.5">
            {[{ slug: '', name: t('allTeams') }, ...teams.data].map((item) => (
              <button
                key={item.slug}
                type="button"
                role="tab"
                aria-selected={team === item.slug}
                onClick={() => setTeam(item.slug)}
                className={cn('rounded-md px-3 py-1.5 text-sm font-medium', team === item.slug ? 'bg-brand-600 text-white' : 'text-slate-600 hover:bg-slate-50')}
              >
                {item.name}
              </button>
            ))}
          </div>
        )}
      </div>

      {overview.error && <Alert>{errorMessage(overview.error, '')}</Alert>}
      {overview.isPending && (
        <div className="flex justify-center p-10">
          <Spinner className="size-6 text-brand-600" />
        </div>
      )}

      {data && (
        <>
          <div className="grid grid-cols-2 gap-3 lg:grid-cols-6">
            <div className="col-span-2">
              <StatCard
                dark
                label={data.present_now === null ? t('cards.present') : t('cards.presentNow')}
                value={data.present_now ?? data.present}
                hint={t('cards.ofExpected', { count: data.expected })}
              />
            </div>
            <StatCard
              label={t('cards.onTime')}
              dot={statusStyles.on_time.dot}
              value={data.counts.on_time}
              hint={<Trend now={data.counts.on_time} before={data.previous_counts.on_time} label={t('cards.vsDayBefore')} />}
            />
            <StatCard
              label={t('cards.late')}
              dot={statusStyles.late.dot}
              value={data.counts.late}
              hint={<Trend now={data.counts.late} before={data.previous_counts.late} label={t('cards.vsDayBefore')} goodWhenUp={false} />}
            />
            <StatCard label={t('cards.absent')} dot={statusStyles.absent.dot} value={data.counts.absent} hint={t('cards.absentHint')} />
            <StatCard label={t('cards.pendingReview')} dot={statusStyles.pending_review.dot} value={data.counts.pending_review} hint={t('cards.pendingHint')} />
          </div>

          <div className="grid gap-4 lg:grid-cols-5">
            <Panel className="lg:col-span-2" title={t('byDate.title')}>
              <div className="mb-4 flex flex-wrap items-center gap-1">
                {dayOptions.map((option) => (
                  <button
                    key={option.key}
                    type="button"
                    onClick={() => setDate(option.value)}
                    aria-pressed={date === option.value}
                    className={cn('rounded-md px-2.5 py-1 text-xs font-medium', date === option.value ? 'bg-brand-50 text-brand-700' : 'text-slate-500 hover:bg-slate-50')}
                  >
                    {t(`byDate.${option.key}`)}
                  </button>
                ))}
                <label className="sr-only" htmlFor="overview-date">
                  {t('byDate.pick')}
                </label>
                <Input id="overview-date" type="date" className="ms-auto h-8 w-40 text-xs" value={date} max={today} onChange={(event) => event.target.value && setDate(event.target.value)} />
              </div>
              <div className="space-y-4">
                <ContactList title={t('cards.late')} items={data.late} empty={t('byDate.noneLate')} dot={statusStyles.late.dot} />
                <ContactList title={t('cards.absent')} items={data.absent} empty={t('byDate.noneAbsent')} dot={statusStyles.absent.dot} />
              </div>
            </Panel>

            <Panel className="lg:col-span-3" title={t('punctuality.title')} hint={t('punctuality.hint')}>
              <StackedBarChart
                label={t('punctuality.title')}
                format={(value) => String(Math.round(value))}
                buckets={data.punctuality.map((day) => ({
                  label: formatDay(day.date, language, { day: 'numeric' }),
                  title: formatDay(day.date, language, { weekday: 'short', month: 'short', day: 'numeric' }),
                  values: { on_time: day.on_time, late: day.late, absent: day.absent },
                }))}
                series={[
                  { key: 'on_time', label: t('cards.onTime'), color: SERIES_COLORS.onTime },
                  { key: 'late', label: t('cards.late'), color: SERIES_COLORS.late },
                  { key: 'absent', label: t('cards.absent'), color: SERIES_COLORS.absent },
                ]}
              />
            </Panel>
          </div>

          <div className="grid gap-4 lg:grid-cols-3">
            <Panel
              title={t('review.title')}
              action={
                <Link to="/app/attendance" className="text-xs font-medium text-brand-700 hover:underline">
                  {t('review.openAll')}
                </Link>
              }
            >
              {data.needs_review.length === 0 ? (
                <p className="py-6 text-center text-sm text-slate-500">{t('review.none')}</p>
              ) : (
                <ul className="space-y-3">
                  {data.needs_review.slice(0, 6).map((record) => (
                    <li key={record.id} className="flex items-start justify-between gap-3 text-sm" data-testid="review-item">
                      <div className="min-w-0">
                        <p className="truncate font-medium">{record.member.name}</p>
                        <p className="text-xs text-slate-500">{reviewLine(record)}</p>
                      </div>
                      <RecordStatus record={record} />
                    </li>
                  ))}
                </ul>
              )}
            </Panel>

            <Panel title={t('live.title')} hint={date === today ? undefined : t('live.alwaysNow')}>
              {data.live.length === 0 ? (
                <p className="py-6 text-center text-sm text-slate-500">{t('live.none')}</p>
              ) : (
                <ul className="space-y-3">
                  {data.live.map((member) => (
                    <li key={member.id} className="flex items-center gap-3 text-sm" data-testid="live-member">
                      <span className="relative">
                        <Avatar name={member.name} />
                        <span className="absolute -end-0.5 -bottom-0.5 size-2.5 rounded-full border-2 border-white bg-emerald-500" aria-hidden="true" />
                      </span>
                      <span className="min-w-0">
                        <span className="block truncate font-medium">{member.name}</span>
                        <span className="block truncate text-xs text-slate-500">{[member.role && t(`roles.${member.role}`), member.team].filter(Boolean).join(' · ')}</span>
                      </span>
                    </li>
                  ))}
                </ul>
              )}
            </Panel>

            <Panel title={t('teams.title')} hint={t('teams.hint', { from: formatDay(data.week.from, language, { month: 'short', day: 'numeric' }), to: formatDay(data.week.to, language, { month: 'short', day: 'numeric' }) })}>
              {data.teams.length === 0 ? (
                <p className="py-6 text-center text-sm text-slate-500">{t('teams.none')}</p>
              ) : (
                <ul className="space-y-3">
                  {data.teams.map((row) => (
                    <li key={row.team.slug} className="text-sm" data-testid="team-row">
                      <div className="mb-1 flex justify-between">
                        <span className="font-medium">{row.team.name}</span>
                        <span>{row.punctuality_rate == null ? '—' : `${row.punctuality_rate}%`}</span>
                      </div>
                      <div className="h-2 overflow-hidden rounded-full bg-slate-100" aria-hidden="true">
                        <div className="h-full rounded-full bg-linear-to-r from-indigo-500 to-cyan-500" style={{ width: `${row.punctuality_rate ?? 0}%` }} />
                      </div>
                    </li>
                  ))}
                </ul>
              )}
              <p className="mt-4 text-xs text-slate-500">{t('connectedNote')}</p>
            </Panel>
          </div>
        </>
      )}
    </div>
  )
}
