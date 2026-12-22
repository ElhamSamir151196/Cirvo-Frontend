import { useAccessLinks } from '@/features/access-links/api/accessLinksApi'
import type { AccessLink } from '@/features/access-links/types'
import { useCorrectionRequests } from '@/features/attendance/api/attendanceApi'
import { useMyDay } from '@/features/dashboard/api/dashboardApi'
import type { MyDay } from '@/features/dashboard/types'
import { minutesUntil } from '@/features/dashboard/utils'
import { useUnreadTotal } from '@/features/messages/api/messagesApi'
import { useCurrentMembership } from '@/features/organization/hooks/useCurrentMembership'

export type Notification =
  | { kind: 'guests'; key: string; count: number; link: AccessLink }
  | { kind: 'session'; key: string; count: 1; minutes: number; session: NonNullable<MyDay['next_session']> }
  | { kind: 'corrections'; key: string; count: number }
  | { kind: 'messages'; key: string; count: number }

const SOON_MINUTES = 30

/**
 * What needs you right now, most urgent first. It is read from the features themselves, so an item goes away
 * when it is dealt with, on any device; there is no history and nothing to mark as read.
 */
export function useNotifications(): { items: Notification[]; loading: boolean } {
  const { can } = useCurrentMembership()
  const links = useAccessLinks({ enabled: can('access_links.manage'), everyMs: 20_000 })
  const day = useMyDay({ enabled: can('office.enter'), everyMs: 120_000 })
  const corrections = useCorrectionRequests(can('attendance.adjust'), 120_000)
  const unread = useUnreadTotal(can('messages.send'))

  const items: Notification[] = (links.data?.links ?? [])
    .filter((link) => link.status === 'active' && (link.pending_guests_count ?? 0) > 0)
    .map((link) => ({ kind: 'guests', key: `guests-${link.id}`, count: link.pending_guests_count!, link }))

  const session = day.data?.next_session
  if (session) {
    const minutes = minutesUntil(session.starts_at)
    if (minutes <= SOON_MINUTES) items.push({ kind: 'session', key: `session-${session.id}`, count: 1, minutes, session })
  }
  if (corrections.data?.length) items.push({ kind: 'corrections', key: 'corrections', count: corrections.data.length })
  if (unread.data) items.push({ kind: 'messages', key: 'messages', count: unread.data })

  return { items, loading: links.isLoading || day.isLoading || corrections.isLoading || unread.isLoading }
}
