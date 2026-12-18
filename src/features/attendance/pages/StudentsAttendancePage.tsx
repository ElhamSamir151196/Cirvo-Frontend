import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Alert } from '@/components/ui/Alert'
import { Avatar } from '@/components/ui/Avatar'
import { Button } from '@/components/ui/Button'
import { Input } from '@/components/ui/Input'
import { Spinner } from '@/components/ui/Spinner'
import { errorMessage } from '@/features/auth/utils/serverErrors'
import { useOrganizationToday } from '@/features/schedules/hooks'
import { formatTime } from '@/features/schedules/utils/dates'
import { cn } from '@/lib/utils/cn'
import { useStudentsAttendance } from '../api/attendanceApi'
import { ConnectedCell } from '../components/ConnectedCell'
import { CsvModal } from '../components/CsvModal'
import { RequestEditModal } from '../components/RequestEditModal'
import { StatCard } from '../components/StatCard'
import { RecordStatus } from '../components/StatusBadge'
import type { AttendanceRecord } from '../types'
import { formatDuration } from '../utils/format'

/** Mentor "Students' attendance": students of the sessions they're part of; changes go through admins. */
export function StudentsAttendancePage() {
  const { t, i18n } = useTranslation('attendance')
  const language = i18n.resolvedLanguage ?? 'en'
  const { today } = useOrganizationToday()
  const [date, setDate] = useState(today)
  const [requesting, setRequesting] = useState<AttendanceRecord | null>(null)
  const [exporting, setExporting] = useState(false)
  const students = useStudentsAttendance(date)

  const counts = students.data?.counts
  const sessionTitles = [...new Set(students.data?.records.map((record) => record.session.title) ?? [])]

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold">{t('students.title')}</h1>
          <p className="mt-1 text-sm text-slate-500">
            {sessionTitles.length > 0 && `${sessionTitles.join(', ')}, ${date === today ? t('students.today') : date}. `}
            {t('students.subtitle')}
          </p>
        </div>
        <div className="flex gap-2">
          <label className="sr-only" htmlFor="students-date">
            {t('filters.date')}
          </label>
          <Input id="students-date" type="date" className="w-44" value={date} max={today} onChange={(event) => event.target.value && setDate(event.target.value)} />
          <Button variant="outline" onClick={() => setExporting(true)} disabled={!students.data?.records.length}>
            {t('day.export')}
          </Button>
        </div>
      </div>

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <StatCard label={t('students.present')} value={counts?.present ?? '—'} hint={counts && t('students.of', { count: counts.expected })} />
        <StatCard label={t('status.late')} value={counts?.late ?? '—'} />
        <StatCard label={t('status.absent')} value={counts?.absent ?? '—'} />
        <StatCard label={t('students.averageConnected')} value={counts?.average_connected_minutes != null ? formatDuration(counts.average_connected_minutes) : '—'} />
      </div>

      <section className="rounded-2xl border border-slate-200 bg-white">
        {students.isPending && (
          <div className="flex justify-center p-10">
            <Spinner className="size-6 text-brand-600" />
          </div>
        )}
        {students.error && <Alert className="m-4">{errorMessage(students.error, '')}</Alert>}
        {students.data?.records.length === 0 && <p className="p-10 text-center text-sm text-slate-500">{t('students.empty')}</p>}

        {!!students.data?.records.length && (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[52rem] text-sm">
              <thead>
                <tr className="border-b border-slate-100 text-xs text-slate-500">
                  {(['student', 'schedule', 'firstJoin', 'lateness', 'connected', 'status'] as const).map((column) => (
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
                {students.data.records.map((record) => (
                  <tr key={record.id} className="border-b border-slate-50 last:border-0" data-testid="student-row">
                    <td className="px-4 py-3">
                      <div className="flex items-center gap-3">
                        <Avatar name={record.member.name} />
                        <span className="font-medium">{record.member.name}</span>
                      </div>
                    </td>
                    <td className="px-4 py-3">
                      <p>{record.session.title}</p>
                      <p className="text-xs text-slate-500">
                        {formatTime(record.session.start_time, language)} – {formatTime(record.session.end_time, language)}
                      </p>
                    </td>
                    <td className="px-4 py-3">{record.first_join ? formatTime(record.first_join, language) : '—'}</td>
                    <td className={cn('px-4 py-3', record.counted_lateness_minutes > 0 && 'font-medium text-amber-700')}>
                      {record.first_join ? t('minutes', { count: record.counted_lateness_minutes }) : '—'}
                    </td>
                    <td className="px-4 py-3">
                      <ConnectedCell connected={record.connected_minutes} scheduled={record.scheduled_minutes} />
                    </td>
                    <td className="px-4 py-3">
                      <RecordStatus record={record} />
                    </td>
                    <td className="px-4 py-3 text-end">
                      {record.pending_request ? (
                        <span className="text-xs text-violet-700">{t('request.sent')}</span>
                      ) : (
                        <Button variant="outline" className="h-8 px-3 text-xs" onClick={() => setRequesting(record)} aria-label={t('request.open', { name: record.member.name })}>
                          {t('request.button')}
                        </Button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {requesting && <RequestEditModal record={requesting} onClose={() => setRequesting(null)} />}
      {exporting && students.data && <CsvModal records={students.data.records} onClose={() => setExporting(false)} />}
    </div>
  )
}
