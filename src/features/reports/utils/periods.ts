import { addMonths } from '@/features/attendance/utils/format'
import { addDays, formatDay } from '@/features/schedules/utils/dates'
import type { ReportPeriod } from '../types'

/** The anchor date of the window before / after the one containing `date`. */
export const shiftPeriod = (period: ReportPeriod, date: string, direction: 1 | -1) => {
  if (period === 'daily') return addDays(date, direction)
  if (period === 'weekly') return addDays(date, 7 * direction)

  return `${addMonths(date.slice(0, 7), direction)}-01`
}

/** Short x-axis label of a chart bucket. */
export const bucketLabel = (period: ReportPeriod, from: string, language: string) =>
  formatDay(from, language, period === 'monthly' ? { month: 'short' } : { month: 'short', day: 'numeric' })

/** "Mar 20 – Mar 26, 2027", "March 2027" or "Sat, Mar 20, 2027". */
export const windowLabel = (period: ReportPeriod, from: string, to: string, language: string) => {
  if (period === 'monthly') return formatDay(from, language, { month: 'long', year: 'numeric' })
  if (from === to) return formatDay(from, language, { weekday: 'short', month: 'short', day: 'numeric', year: 'numeric' })

  return `${formatDay(from, language, { month: 'short', day: 'numeric' })} – ${formatDay(to, language, { month: 'short', day: 'numeric', year: 'numeric' })}`
}

/** Whole hours, as on the design's axis and table ("76h"). */
export const hours = (minutes: number) => `${Math.round(minutes / 60)}h`
