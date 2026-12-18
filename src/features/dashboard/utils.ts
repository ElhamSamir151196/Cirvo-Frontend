/** "morning" (before 12:00), "afternoon" (before 17:00) or "evening", in the organization's timezone. */
export const partOfDay = (timeZone: string, now: Date = new Date()) => {
  const hour = Number(new Intl.DateTimeFormat('en-GB', { hour: '2-digit', hourCycle: 'h23', timeZone }).format(now))

  return hour < 12 ? 'morning' : hour < 17 ? 'afternoon' : 'evening'
}

/** Whole minutes from now until an ISO time (negative once it has passed). */
export const minutesUntil = (iso: string, now: Date = new Date()) => Math.round((new Date(iso).getTime() - now.getTime()) / 60_000)

/** First name for the greeting ("Mona Adel" → "Mona"). */
export const firstName = (name: string) => name.trim().split(/\s+/)[0] ?? name
