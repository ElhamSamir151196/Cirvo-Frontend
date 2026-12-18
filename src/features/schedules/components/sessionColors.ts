import type { ScheduleColor } from '../types'

/** Calendar block colors of the Schedules design. */
export const sessionColors: Record<ScheduleColor, { block: string; bar: string; swatch: string }> = {
  purple: { block: 'bg-violet-500 text-white', bar: 'bg-violet-500', swatch: 'bg-violet-500' },
  blue: { block: 'bg-blue-500 text-white', bar: 'bg-blue-500', swatch: 'bg-blue-500' },
  teal: { block: 'bg-teal-700 text-white', bar: 'bg-teal-700', swatch: 'bg-teal-700' },
  pink: { block: 'bg-pink-500 text-white', bar: 'bg-pink-500', swatch: 'bg-pink-500' },
  amber: { block: 'bg-amber-500 text-white', bar: 'bg-amber-500', swatch: 'bg-amber-500' },
  green: { block: 'bg-emerald-600 text-white', bar: 'bg-emerald-600', swatch: 'bg-emerald-600' },
}

export const SCHEDULE_COLORS = Object.keys(sessionColors) as ScheduleColor[]
