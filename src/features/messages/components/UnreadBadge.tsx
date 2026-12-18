import { useTranslation } from 'react-i18next'
import { useUnreadTotal } from '../api/messagesApi'

/** Unread messages next to "Messages" in the sidebar. */
export function UnreadBadge() {
  const { t } = useTranslation('messages')
  const unread = useUnreadTotal(true)
  const count = unread.data ?? 0
  if (count === 0) return null

  return (
    <span className="ms-auto rounded-full bg-brand-600 px-1.5 text-[11px] font-semibold text-white" aria-label={t('unread', { count })} data-testid="unread-badge">
      {count > 99 ? '99+' : count}
    </span>
  )
}
