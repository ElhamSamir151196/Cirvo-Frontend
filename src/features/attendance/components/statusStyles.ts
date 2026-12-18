import type { AttendanceStatus } from '../types'

/** Colors of each status: the pill, the calendar day and its dot (design legend of "My attendance"). */
export const statusStyles: Record<AttendanceStatus, { pill: string; day: string; dot: string }> = {
  on_time: { pill: 'bg-emerald-50 text-emerald-700', day: 'bg-emerald-50 text-emerald-900', dot: 'bg-emerald-600' },
  late: { pill: 'bg-amber-50 text-amber-700', day: 'bg-amber-50 text-amber-900', dot: 'bg-amber-700' },
  absent: { pill: 'bg-rose-50 text-rose-700', day: 'bg-rose-50 text-rose-900', dot: 'bg-rose-500' },
  partial: { pill: 'bg-indigo-50 text-indigo-700', day: 'bg-indigo-50 text-indigo-900', dot: 'bg-indigo-700' },
  excused: { pill: 'bg-sky-50 text-sky-700', day: 'bg-slate-100 text-slate-700', dot: 'bg-sky-400' },
  pending_review: { pill: 'bg-violet-50 text-violet-700', day: 'bg-violet-50 text-violet-900', dot: 'bg-violet-500' },
  scheduled: { pill: 'bg-slate-100 text-slate-600', day: 'bg-slate-100 text-slate-500', dot: 'bg-slate-400' },
}

/** Order of the summary cards and the legend. */
export const STATUS_ORDER: AttendanceStatus[] = ['on_time', 'late', 'absent', 'partial', 'excused', 'pending_review']
