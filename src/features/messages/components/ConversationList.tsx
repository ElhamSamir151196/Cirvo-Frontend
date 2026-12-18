import { useTranslation } from 'react-i18next'
import { Avatar } from '@/components/ui/Avatar'
import { Icon } from '@/components/ui/Icon'
import { cn } from '@/lib/utils/cn'
import type { Conversation } from '../types'

function UnreadCount({ count }: { count: number }) {
  const { t } = useTranslation('messages')
  if (count === 0) return null

  return (
    <span className="ms-auto rounded-full bg-brand-600 px-1.5 text-[11px] font-semibold text-white" aria-label={t('unread', { count })}>
      {count > 99 ? '99+' : count}
    </span>
  )
}

/** Left column: channels, then direct messages, with unread counts. */
export function ConversationList({
  conversations,
  selectedId,
  onSelect,
  onNewMessage,
  onNewChannel,
}: {
  conversations: Conversation[]
  selectedId: string | null
  onSelect: (conversation: Conversation) => void
  onNewMessage: () => void
  onNewChannel?: () => void
}) {
  const { t } = useTranslation('messages')
  const channels = conversations.filter((item) => item.kind === 'channel')
  const direct = conversations.filter((item) => item.kind === 'direct')

  const item = (conversation: Conversation, label: React.ReactNode) => (
    <li key={conversation.id}>
      <button
        type="button"
        onClick={() => onSelect(conversation)}
        aria-current={conversation.id === selectedId ? 'true' : undefined}
        className={cn(
          'flex w-full items-center gap-2 rounded-lg px-3 py-2 text-start text-sm',
          conversation.id === selectedId ? 'bg-brand-50 font-semibold text-brand-700' : 'text-slate-700 hover:bg-slate-50',
          conversation.unread_count > 0 && conversation.id !== selectedId && 'font-semibold text-slate-900',
        )}
      >
        {label}
        <UnreadCount count={conversation.id === selectedId ? 0 : conversation.unread_count} />
      </button>
    </li>
  )

  return (
    <div className="flex h-full flex-col gap-4 overflow-y-auto p-3">
      <section aria-labelledby="channels-heading">
        <div className="flex items-center justify-between px-3 pb-1">
          <h2 id="channels-heading" className="text-xs font-semibold text-slate-500">
            {t('channels')}
          </h2>
          {onNewChannel && (
            <button type="button" onClick={onNewChannel} className="rounded p-0.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700" aria-label={t('channel.new')}>
              <Icon name="plus" className="size-4" />
            </button>
          )}
        </div>
        <ul className="space-y-0.5" data-testid="channel-list">
          {channels.map((conversation) =>
            item(
              conversation,
              <span className="truncate">
                <span className="text-slate-400" aria-hidden="true">
                  #{' '}
                </span>
                {conversation.name}
              </span>,
            ),
          )}
        </ul>
      </section>

      <section aria-labelledby="direct-heading">
        <div className="flex items-center justify-between px-3 pb-1">
          <h2 id="direct-heading" className="text-xs font-semibold text-slate-500">
            {t('direct')}
          </h2>
          <button type="button" onClick={onNewMessage} className="rounded p-0.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700" aria-label={t('newMessage')}>
            <Icon name="plus" className="size-4" />
          </button>
        </div>
        {direct.length === 0 ? (
          <p className="px-3 text-xs text-slate-400">{t('noDirect')}</p>
        ) : (
          <ul className="space-y-0.5" data-testid="direct-list">
            {direct.map((conversation) =>
              item(
                conversation,
                <span className="flex min-w-0 items-center gap-2">
                  <Avatar name={conversation.name ?? '?'} />
                  <span className="truncate">{conversation.name}</span>
                </span>,
              ),
            )}
          </ul>
        )}
      </section>
    </div>
  )
}
