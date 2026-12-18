/**
 * Calendar math on local dates ("YYYY-MM-DD") of the organization's timezone.
 * Dates are handled as UTC midnights so the browser's own timezone never shifts a day.
 */

const toDate = (date: string) => new Date(`${date}T00:00:00Z`)
const toIso = (date: Date) => date.toISOString().slice(0, 10)

/** Today in a timezone, e.g. todayIn('Africa/Cairo') → "2026-12-19". */
export const todayIn = (timeZone: string, now: Date = new Date()) =>
  new Intl.DateTimeFormat('en-CA', { timeZone, year: 'numeric', month: '2-digit', day: '2-digit' }).format(now)

export const addDays = (date: string, days: number) => {
  const value = toDate(date)
  value.setUTCDate(value.getUTCDate() + days)
  return toIso(value)
}

/** 0 = Sunday … 6 = Saturday (same numbers as the API). */
export const dayOfWeek = (date: string) => toDate(date).getUTCDay()

/** Weeks start on Saturday, as in the design (Sat → Fri). */
export const WEEK_START = 6

export const weekStart = (date: string) => addDays(date, -((dayOfWeek(date) - WEEK_START + 7) % 7))

export const weekDays = (start: string) => Array.from({ length: 7 }, (_, index) => addDays(start, index))

/** Weekday numbers in display order: Sat, Sun, … Fri. */
export const WEEKDAYS = Array.from({ length: 7 }, (_, index) => (WEEK_START + index) % 7)

/** "09:30" → 570 */
export const minutesOf = (time: string) => {
  const [hours, minutes] = time.split(':').map(Number)
  return hours * 60 + minutes
}

export const formatDay = (date: string, language: string, options?: Intl.DateTimeFormatOptions) => {
  if (options) return new Intl.DateTimeFormat(language, { ...options, timeZone: 'UTC' }).format(toDate(date))

  // Calendar column header, "Sat 28" as in the design (Intl alone gives "28 Sat").
  const weekday = new Intl.DateTimeFormat(language, { weekday: 'short', timeZone: 'UTC' }).format(toDate(date))
  const day = new Intl.DateTimeFormat(language, { day: 'numeric', timeZone: 'UTC' }).format(toDate(date))
  return `${weekday} ${day}`
}

export const formatWeekday = (day: number, language: string) =>
  // 2023-01-01 was a Sunday.
  new Intl.DateTimeFormat(language, { weekday: 'short', timeZone: 'UTC' }).format(toDate(addDays('2023-01-01', day)))

/** "13:00" → "1:00 PM" (or the language's own format). */
export const formatTime = (time: string, language: string) => {
  const [hours, minutes] = time.split(':').map(Number)
  return new Intl.DateTimeFormat(language, { hour: 'numeric', minute: '2-digit', timeZone: 'UTC' }).format(new Date(Date.UTC(2023, 0, 1, hours, minutes)))
}

export const formatHour = (hour: number, language: string) =>
  new Intl.DateTimeFormat(language, { hour: 'numeric', timeZone: 'UTC' }).format(new Date(Date.UTC(2023, 0, 1, hour)))

/** "Africa/Cairo" → "Cairo" */
export const cityOf = (timeZone: string) => (timeZone.split('/').pop() ?? timeZone).replace(/_/g, ' ')

/** Every IANA timezone the browser knows, with the organization's first. */
export const timezoneOptions = (preferred: string) => {
  const known = typeof Intl.supportedValuesOf === 'function' ? Intl.supportedValuesOf('timeZone') : ['UTC']
  return [preferred, ...known.filter((zone) => zone !== preferred)]
}
