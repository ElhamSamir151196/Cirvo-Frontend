import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Alert } from '@/components/ui/Alert'
import { Avatar } from '@/components/ui/Avatar'
import { Button } from '@/components/ui/Button'
import { Icon } from '@/components/ui/Icon'
import { Select } from '@/components/ui/Select'
import { Spinner } from '@/components/ui/Spinner'
import { errorMessage } from '@/features/auth/utils/serverErrors'
import { useTeams } from '@/features/members/api/membersApi'
import { useCurrentMembership } from '@/features/organization/hooks/useCurrentMembership'
import { useOrganizationToday } from '@/features/schedules/hooks'
import { cn } from '@/lib/utils/cn'
import { downloadReportCsv, useAttendanceReport } from '../api/reportsApi'
import { GroupedBarChart, TrendChart } from '../components/Charts'
import { SERIES_COLORS } from '../components/chartScale'
import { EmailScheduleModal } from '../components/EmailScheduleModal'
import type { ReportFilters, ReportPeriod } from '../types'
import { bucketLabel, hours, shiftPeriod, windowLabel } from '../utils/periods'

const PERIODS: ReportPeriod[] = ['daily', 'weekly', 'monthly']
const ROLES = ['admin', 'mentor', 'student'] as const

/** "Reports": scheduled vs attended, punctuality and connected time per day, week or month. */
export function ReportsPage() {
  const { t, i18n } = useTranslation('reports')
  const language = i18n.resolvedLanguage ?? 'en'
  const { can } = useCurrentMembership()
  const { today } = useOrganizationToday()
  const [period, setPeriod] = useState<ReportPeriod>('weekly')
  const [date, setDate] = useState(today)
  const [filters, setFilters] = useState<ReportFilters>({ team: '', role: '' })
  const [scheduling, setScheduling] = useState(false)
  const [exporting, setExporting] = useState(false)
  const [exportError, setExportError] = useState<unknown>(null)

  const canExport = can('reports.export')
  const report = useAttendanceReport(period, date, filters)
  const teams = useTeams(can('members.view'))
  const data = report.data

  const buckets = (data?.series ?? []).map((bucket) => ({
    label: bucketLabel(period, bucket.from, language),
    title: windowLabel(period, bucket.from, bucket.to, language),
    values: { scheduled: bucket.scheduled_minutes / 60, connected: bucket.connected_minutes / 60, punctuality: bucket.punctuality_rate },
  }))

  const exportCsv = async () => {
    setExporting(true)
    setExportError(null)
    try {
      await downloadReportCsv(period, date, filters)
    } catch (error) {
      setExportError(error)
    } finally {
      setExporting(false)
    }
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold">{t('title')}</h1>
          <p className="mt-1 text-sm text-slate-500">{t('subtitle')}</p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <div role="tablist" aria-label={t('period')} className="flex rounded-lg border border-slate-200 bg-white p-0.5">
            {PERIODS.map((value) => (
              <button
                key={value}
                type="button"
                role="tab"
                aria-selected={period === value}
                onClick={() => setPeriod(value)}
                className={cn('rounded-md px-3 py-1.5 text-sm font-medium', period === value ? 'bg-brand-600 text-white' : 'text-slate-600 hover:bg-slate-50')}
              >
                {t(`periods.${value}`)}
              </button>
            ))}
          </div>
          {canExport && (
            <>
              <Button variant="outline" onClick={exportCsv} loading={exporting} disabled={!data?.members.length}>
                {t('exportCsv')}
              </Button>
              <Button onClick={() => setScheduling(true)}>
                <Icon name="mail" className="size-4" />
                {t('emailSchedule')}
              </Button>
            </>
          )}
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-3">
        <div className="flex items-center gap-1 rounded-lg border border-slate-200 bg-white p-0.5">
          <Button variant="ghost" className="size-8 p-0" onClick={() => setDate(shiftPeriod(period, date, -1))} aria-label={t('previous')}>
            <Icon name="chevron" className="size-4 rotate-90 rtl:-rotate-90" />
          </Button>
          <span className="min-w-44 px-2 text-center text-sm font-medium" aria-live="polite">
            {data ? windowLabel(period, data.from, data.to, language) : '…'}
          </span>
          <Button
            variant="ghost"
            className="size-8 p-0"
            onClick={() => setDate(shiftPeriod(period, date, 1))}
            disabled={!data || data.to >= today}
            aria-label={t('next')}
          >
            <Icon name="chevron" className="size-4 -rotate-90 rtl:rotate-90" />
          </Button>
        </div>
        {can('members.view') && (
          <Select
            aria-label={t('filters.team')}
            className="w-40"
            value={filters.team}
            onChange={(event) => setFilters((current) => ({ ...current, team: event.target.value }))}
            placeholder={t('filters.allTeams')}
            options={(teams.data ?? []).map((team) => ({ value: team.slug, label: team.name }))}
          />
        )}
        <Select
          aria-label={t('filters.role')}
          className="w-36"
          value={filters.role}
          onChange={(event) => setFilters((current) => ({ ...current, role: event.target.value }))}
          placeholder={t('filters.allRoles')}
          options={ROLES.map((role) => ({ value: role, label: t(`roles.${role}`) }))}
        />
      </div>

      {report.error && <Alert>{errorMessage(report.error, '')}</Alert>}
      {exportError != null && <Alert>{errorMessage(exportError, t('exportFailed'))}</Alert>}

      {report.isPending ? (
        <div className="flex justify-center p-10">
          <Spinner className="size-6 text-brand-600" />
        </div>
      ) : (
        data && (
          <>
            <div className="grid gap-4 lg:grid-cols-5">
              <section className="rounded-2xl border border-slate-200 bg-white p-5 lg:col-span-3">
                <h2 className="font-semibold">{t('charts.hours')}</h2>
                <p className="mb-3 text-xs text-slate-500">{t('charts.hoursHint')}</p>
                <GroupedBarChart
                  label={t('charts.hours')}
                  buckets={buckets}
                  format={(value) => `${Math.round(value)}h`}
                  series={[
                    { key: 'scheduled', label: t('charts.scheduled'), color: SERIES_COLORS.scheduled },
                    { key: 'connected', label: t('charts.connected'), color: SERIES_COLORS.connected },
                  ]}
                />
              </section>
              <section className="rounded-2xl border border-slate-200 bg-white p-5 lg:col-span-2">
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <h2 className="font-semibold">{t('charts.punctuality')}</h2>
                    <p className="mb-3 text-xs text-slate-500">{t('charts.punctualityHint')}</p>
                  </div>
                  <p className="text-2xl font-bold" data-testid="punctuality-rate">
                    {data.totals.punctuality_rate == null ? '—' : `${data.totals.punctuality_rate}%`}
                  </p>
                </div>
                <TrendChart
                  label={t('charts.punctuality')}
                  buckets={buckets}
                  format={(value) => `${Math.round(value)}%`}
                  series={[{ key: 'punctuality', label: t('charts.punctualityRate'), color: SERIES_COLORS.trend }]}
                />
              </section>
            </div>

            <section className="rounded-2xl border border-slate-200 bg-white">
              <div className="flex flex-wrap items-baseline justify-between gap-2 border-b border-slate-100 p-4">
                <h2 className="font-semibold">{t('byMember')}</h2>
                <p className="text-xs text-slate-500">{t('finalOnly')}</p>
              </div>
              {data.members.length === 0 ? (
                <p className="p-10 text-center text-sm text-slate-500">{t('empty')}</p>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full min-w-[56rem] text-sm">
                    <thead>
                      <tr className="border-b border-slate-100 text-xs text-slate-500">
                        {(['member', 'role', 'sessions', 'punctuality', 'lateness', 'connected', 'leftEarly'] as const).map((column) => (
                          <th key={column} scope="col" className="px-4 py-3 text-start font-medium">
                            {t(`columns.${column}`)}
                          </th>
                        ))}
                      </tr>
                    </thead>
                    <tbody>
                      {data.members.map((row) => (
                        <tr key={row.member.id} className="border-b border-slate-50 last:border-0" data-testid="report-row">
                          <td className="px-4 py-3">
                            <div className="flex items-center gap-3">
                              <Avatar name={row.member.name} />
                              <div>
                                <p className="font-medium">{row.member.name}</p>
                                <p className="text-xs text-slate-500">{row.member.team?.name ?? '—'}</p>
                              </div>
                            </div>
                          </td>
                          <td className="px-4 py-3 text-slate-600">{row.member.role ? t(`roles.${row.member.role}`) : '—'}</td>
                          <td className="px-4 py-3">
                            {row.sessions_attended} / {row.sessions_counted}
                            {row.excused > 0 && <span className="ms-1.5 text-xs text-slate-400">{t('excused', { count: row.excused })}</span>}
                          </td>
                          <td className="px-4 py-3">
                            {row.punctuality_rate == null ? (
                              '—'
                            ) : (
                              <div className="flex items-center gap-2">
                                <div className="h-1.5 w-24 overflow-hidden rounded-full bg-slate-100" aria-hidden="true">
                                  <div className="h-full rounded-full bg-linear-to-r from-indigo-500 to-cyan-500" style={{ width: `${row.punctuality_rate}%` }} />
                                </div>
                                <span className="font-medium">{row.punctuality_rate}%</span>
                              </div>
                            )}
                          </td>
                          <td className={cn('px-4 py-3', (row.average_lateness_minutes ?? 0) > 0 && 'text-amber-700')}>
                            {row.average_lateness_minutes == null ? '—' : t('minutes', { count: Math.round(row.average_lateness_minutes) })}
                          </td>
                          <td className="px-4 py-3">
                            {hours(row.connected_minutes)} / {hours(row.scheduled_minutes)}
                          </td>
                          <td className={cn('px-4 py-3', row.left_early > 0 && 'font-medium text-violet-700')}>{row.left_early}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </section>
            <p className="text-xs text-slate-500">{t('connectedNote')}</p>
          </>
        )
      )}

      {scheduling && <EmailScheduleModal initialFrequency={period} onClose={() => setScheduling(false)} />}
    </div>
  )
}
