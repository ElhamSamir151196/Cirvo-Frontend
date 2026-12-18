import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Alert } from '@/components/ui/Alert'
import { Avatar } from '@/components/ui/Avatar'
import { Button } from '@/components/ui/Button'
import { Input } from '@/components/ui/Input'
import { Select } from '@/components/ui/Select'
import { Spinner } from '@/components/ui/Spinner'
import { errorMessage } from '@/features/auth/utils/serverErrors'
import { useTeams } from '@/features/members/api/membersApi'
import { useOrganizationToday } from '@/features/schedules/hooks'
import { formatTime } from '@/features/schedules/utils/dates'
import { cn } from '@/lib/utils/cn'
import { useCorrectionRequests, useDayAttendance } from '../api/attendanceApi'
import { AdjustModal } from '../components/AdjustModal'
import { ConnectedCell } from '../components/ConnectedCell'
import { CsvModal } from '../components/CsvModal'
import { StatCard } from '../components/StatCard'
import { RecordStatus } from '../components/StatusBadge'
import { STATUS_ORDER, statusStyles } from '../components/statusStyles'
import type { AttendanceRecord, DayFilters } from '../types'

const ROLES = ['admin', 'mentor', 'student'] as const

/** Admin "Today's attendance": every member of every session on one day, with corrections. */
export function AttendancePage() {
  const { t, i18n } = useTranslation('attendance')
  const language = i18n.resolvedLanguage ?? 'en'
  const { today } = useOrganizationToday()
  const [date, setDate] = useState(today)
  const [filters, setFilters] = useState<DayFilters>({ team: '', role: '', status: '' })
  const [adjusting, setAdjusting] = useState<AttendanceRecord | null>(null)
  const [exporting, setExporting] = useState(false)

  const day = useDayAttendance(date, filters)
  const teams = useTeams()
  const requests = useCorrectionRequests()
  const setFilter = (key: keyof DayFilters, value: string) => setFilters((current) => ({ ...current, [key]: value }))

  const showRequests = () => {
    const first = requests.data?.[0]
    if (first) setDate(first.record.session.date)
    setFilters({ team: '', role: '', status: 'pending_review' })
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold">{date === today ? t('day.title') : t('day.titleOn', { date })}</h1>
          <p className="mt-1 text-sm text-slate-500">{t('day.subtitle')}</p>
        </div>
        <Button variant="outline" onClick={() => setExporting(true)} disabled={!day.data?.records.length}>
          {t('day.export')}
        </Button>
      </div>

      {!!requests.data?.length && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-violet-200 bg-violet-50 px-4 py-3 text-sm text-violet-900" role="status">
          <span>{t('day.requestsWaiting', { count: requests.data.length })}</span>
          <Button variant="outline" className="h-8 bg-white px-3 text-xs" onClick={showRequests}>
            {t('day.review')}
          </Button>
        </div>
      )}

      <div className="grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-6">
        {STATUS_ORDER.map((status) => (
          <StatCard key={status} label={t(`status.${status}`)} dot={statusStyles[status].dot} value={day.data?.counts?.[status] ?? '—'} />
        ))}
      </div>

      <section className="rounded-2xl border border-slate-200 bg-white">
        <div className="flex flex-wrap items-center gap-3 border-b border-slate-100 p-4">
          <label className="sr-only" htmlFor="attendance-date">
            {t('filters.date')}
          </label>
          <Input id="attendance-date" type="date" className="w-44" value={date} max={today} onChange={(event) => event.target.value && setDate(event.target.value)} />
          <Select
            aria-label={t('filters.team')}
            className="w-40"
            value={filters.team}
            onChange={(event) => setFilter('team', event.target.value)}
            placeholder={t('filters.allTeams')}
            options={(teams.data ?? []).map((team) => ({ value: team.slug, label: team.name }))}
          />
          <Select
            aria-label={t('filters.role')}
            className="w-36"
            value={filters.role}
            onChange={(event) => setFilter('role', event.target.value)}
            placeholder={t('filters.allRoles')}
            options={ROLES.map((role) => ({ value: role, label: t(`roles.${role}`) }))}
          />
          <Select
            aria-label={t('filters.status')}
            className="w-40"
            value={filters.status}
            onChange={(event) => setFilter('status', event.target.value)}
            placeholder={t('filters.allStatuses')}
            options={[...STATUS_ORDER, 'scheduled' as const].map((status) => ({ value: status, label: t(`status.${status}`) }))}
          />
        </div>

        {day.isPending && (
          <div className="flex justify-center p-10">
            <Spinner className="size-6 text-brand-600" />
          </div>
        )}
        {day.error && <Alert className="m-4">{errorMessage(day.error, '')}</Alert>}
        {day.data?.records.length === 0 && <p className="p-10 text-center text-sm text-slate-500">{t('day.empty')}</p>}

        {!!day.data?.records.length && (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[64rem] text-sm">
              <thead>
                <tr className="border-b border-slate-100 text-xs text-slate-500">
                  {(['member', 'team', 'scheduled', 'firstJoin', 'countedLateness', 'connected', 'disconnects', 'status'] as const).map((column) => (
                    <th key={column} scope="col" className="px-4 py-3 text-start font-medium">
                      {t(`columns.${column}`)}
                    </th>
                  ))}
                  <th scope="col" className="px-4 py-3">
                    <span className="sr-only">{t('columns.actions')}</span>
                  </th>
                </tr>
              </thead>
              <tbody>
                {day.data.records.map((record) => (
                  <tr key={record.id} className="border-b border-slate-50 last:border-0" data-testid="attendance-row">
                    <td className="px-4 py-3">
                      <div className="flex items-center gap-3">
                        <Avatar name={record.member.name} />
                        <div>
                          <p className="font-medium">{record.member.name}</p>
                          <p className="text-xs text-slate-500">{record.member.role ? t(`roles.${record.member.role}`) : ''}</p>
                        </div>
                      </div>
                    </td>
                    <td className="px-4 py-3 text-slate-600">{record.member.team?.name ?? '—'}</td>
                    <td className="px-4 py-3">
                      <p>{formatTime(record.session.start_time, language)}</p>
                      <p className="text-xs text-slate-500">{record.session.title}</p>
                    </td>
                    <td className="px-4 py-3">{record.first_join ? formatTime(record.first_join, language) : '—'}</td>
                    <td className={cn('px-4 py-3', record.counted_lateness_minutes > 0 && 'font-medium text-amber-700')}>
                      {record.first_join ? t('minutes', { count: record.counted_lateness_minutes }) : '—'}
                    </td>
                    <td className="px-4 py-3">
                      <ConnectedCell connected={record.connected_minutes} scheduled={record.scheduled_minutes} />
                    </td>
                    <td className={cn('px-4 py-3', record.disconnects >= 4 && 'font-medium text-violet-700')}>{record.disconnects}</td>
                    <td className="px-4 py-3">
                      <RecordStatus record={record} />
                      {record.adjusted && <span className="ms-1.5 text-xs text-slate-400">{t('adjusted')}</span>}
                    </td>
                    <td className="px-4 py-3 text-end">
                      <Button variant="outline" className="h-8 px-3 text-xs" onClick={() => setAdjusting(record)} aria-label={t('adjust.open', { name: record.member.name })}>
                        {t('adjust.button')}
                      </Button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {adjusting && <AdjustModal record={adjusting} onClose={() => setAdjusting(null)} />}
      {exporting && day.data && <CsvModal records={day.data.records} onClose={() => setExporting(false)} />}
    </div>
  )
}
