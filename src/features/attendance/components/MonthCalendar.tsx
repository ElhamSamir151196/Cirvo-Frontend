import { useTranslation } from 'react-i18next'
import { Icon } from '@/components/ui/Icon'
import { formatWeekday, WEEKDAYS } from '@/features/schedules/utils/dates'
import { cn } from '@/lib/utils/cn'
import type { AttendanceStatus } from '../types'
import { formatMonth, monthGrid } from '../utils/format'
import { statusStyles } from './statusStyles'

const LEGEND: AttendanceStatus[] = ['excused', 'partial', 'absent', 'late', 'on_time']

/** Month of "My attendance": each day colored by its status, today outlined, future days muted. */
export function MonthCalendar({
  month,
  days,
  today,
  onMonthChange,
  canGoForward,
}: {
  month: string
  days: { date: string; status: AttendanceStatus }[]
  today: string
  onMonthChange: (offset: number) => void
  canGoForward: boolean
}) {
  const { t, i18n } = useTranslation('attendance')
  const language = i18n.resolvedLanguage ?? 'en'
  const byDate = new Map(days.map((day) => [day.date, day.status]))

  return (
    <section className="rounded-2xl border border-slate-200 bg-white p-4" aria-label={t('mine.calendar')}>
      <div className="flex items-center justify-between">
        <h2 className="text-sm font-semibold">{formatMonth(month, language)}</h2>
        <div className="flex gap-1">
          <button type="button" onClick={() => onMonthChange(-1)} aria-label={t('mine.previousMonth')} className="rounded-md p-1.5 text-slate-500 hover:bg-slate-100">
            <Icon name="chevron" className="size-4 rotate-90 rtl:-rotate-90" />
          </button>
          <button
            type="button"
            onClick={() => onMonthChange(1)}
            disabled={!canGoForward}
            aria-label={t('mine.nextMonth')}
            className="rounded-md p-1.5 text-slate-500 hover:bg-slate-100 disabled:opacity-30"
          >
            <Icon name="chevron" className="size-4 -rotate-90 rtl:rotate-90" />
          </button>
        </div>
      </div>

      <table className="mt-3 w-full table-fixed border-separate border-spacing-1.5 text-center text-sm">
        <thead>
          <tr>
            {WEEKDAYS.map((day) => (
              <th key={day} scope="col" className="text-xs font-normal text-slate-500">
                {formatWeekday(day, language)}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {monthGrid(month).map((week, index) => (
            <tr key={index}>
              {week.map((date, column) => {
                if (!date) return <td key={column} className="h-12 rounded-lg bg-slate-50" />

                const status = byDate.get(date)
                const future = date > today

                return (
                  <td
                    key={date}
                    data-status={status ?? 'none'}
                    aria-current={date === today ? 'date' : undefined}
                    className={cn(
                      'h-12 rounded-lg align-middle',
                      status ? statusStyles[status].day : 'bg-slate-100 text-slate-500',
                      future && 'text-slate-400',
                      date === today && 'ring-2 ring-sky-400',
                    )}
                  >
                    <span className="block text-sm">{Number(date.slice(8))}</span>
                    {status && (
                      <>
                        <span className={cn('mx-auto mt-1 block size-1.5 rounded-full', statusStyles[status].dot)} aria-hidden="true" />
                        <span className="sr-only">{t(`status.${status}`)}</span>
                      </>
                    )}
                  </td>
                )
              })}
            </tr>
          ))}
        </tbody>
      </table>

      <ul className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-xs text-slate-600">
        {LEGEND.map((status) => (
          <li key={status} className="flex items-center gap-1.5">
            <span className={cn('size-2 rounded-full', statusStyles[status].dot)} aria-hidden="true" />
            {t(`status.${status}`)}
          </li>
        ))}
      </ul>
    </section>
  )
}
