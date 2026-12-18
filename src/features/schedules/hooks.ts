import { useState } from 'react'
import { useCurrentMembership } from '@/features/organization/hooks/useCurrentMembership'
import { addDays, todayIn, weekDays, weekStart } from './utils/dates'

/** The organization's timezone and today's local date in it (read once per mount). */
export function useOrganizationToday() {
  const { organization } = useCurrentMembership()
  const timezone = organization?.timezone ?? 'UTC'
  const [today] = useState(() => todayIn(timezone))

  return { timezone, today }
}

/** A browsable week: `offset` 0 = this week, 1 = next week, -1 = last week. */
export function useWeek(today: string, initialOffset = 0) {
  const [offset, setOffset] = useState(initialOffset)
  const start = addDays(weekStart(today), offset * 7)

  return { offset, setOffset, start, end: addDays(start, 6), days: weekDays(start) }
}
