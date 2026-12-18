import { addDays, dayOfWeek, WEEK_START } from '@/features/schedules/utils/dates'

/** "3h 52m", "45m", "0m" (minutes are whole numbers from the API). */
export const formatDuration = (minutes: number) => {
  const hours = Math.floor(minutes / 60)
  const rest = minutes % 60

  if (hours === 0) return `${rest}m`

  return rest === 0 ? `${hours}h` : `${hours}h ${rest}m`
}

/** Share of the scheduled time spent connected, 0–100 (for the progress bar). */
export const connectedShare = (connected: number, scheduled: number) => (scheduled <= 0 ? 0 : Math.min(100, Math.round((connected / scheduled) * 100)))

/** "2026-12" ± n months. */
export const addMonths = (month: string, months: number) => {
  const [year, index] = month.split('-').map(Number)
  const date = new Date(Date.UTC(year, index - 1 + months, 1))

  return `${date.getUTCFullYear()}-${String(date.getUTCMonth() + 1).padStart(2, '0')}`
}

/** "December 2026" in the given language. */
export const formatMonth = (month: string, language: string) =>
  new Intl.DateTimeFormat(language, { month: 'long', year: 'numeric', timeZone: 'UTC' }).format(new Date(`${month}-01T00:00:00Z`))

/**
 * The weeks of a month for a calendar that starts on Saturday (like the schedules). Days of the
 * neighbouring months are null.
 */
export const monthGrid = (month: string): (string | null)[][] => {
  const first = `${month}-01`
  const last = addDays(`${addMonths(month, 1)}-01`, -1)
  const leading = (dayOfWeek(first) - WEEK_START + 7) % 7
  const cells: (string | null)[] = Array.from({ length: leading }, () => null)

  for (let date = first; date <= last; date = addDays(date, 1)) cells.push(date)
  while (cells.length % 7 !== 0) cells.push(null)

  return Array.from({ length: cells.length / 7 }, (_, week) => cells.slice(week * 7, week * 7 + 7))
}
