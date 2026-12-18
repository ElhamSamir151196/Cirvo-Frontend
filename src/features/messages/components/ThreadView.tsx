import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Alert } from '@/components/ui/Alert'
import { Button } from '@/components/ui/Button'
import { Modal } from '@/components/ui/Modal'
import { Spinner } from '@/components/ui/Spinner'
import { useAuthStore } from '@/features/auth/store/authStore'
import { errorMessage } from '@/features/auth/utils/serverErrors'
import { addDays, formatDay } from '@/features/schedules/utils/dates'
import { newClientId, useChangeMessage, useMarkRead, useSendMessage, useThread } from '../api/messagesApi'
import type { Conversation, Message } from '../types'
import { byDay, flatten } from '../utils/thread'
import { Composer } from './Composer'
import { MessageItem } from './MessageItem'

/** Messages of the same author this close together are shown as one group. */
const GROUP_MS = 5 * 60_000

interface ThreadViewProps {
  conversation: Conversation
  timezone: string
  today: string
  canModerate: boolean
  header: React.ReactNode
}

/** The open conversation: history (with "load earlier"), day separators, the composer and read tracking. */
export function ThreadView({ conversation, timezone, today, canModerate, header }: ThreadViewProps) {
  const { t, i18n } = useTranslation('messages')
  const language = i18n.resolvedLanguage ?? 'en'
  const userId = useAuthStore((state) => state.user?.id)
  const thread = useThread(conversation.id)
  const send = useSendMessage(conversation.id)
  const { edit, remove } = useChangeMessage(conversation.id)
  const markRead = useMarkRead()
  const [deleting, setDeleting] = useState<Message | null>(null)
  const [now, setNow] = useState(() => Date.now())
  const listRef = useRef<HTMLDivElement>(null)
  const markedRef = useRef(conversation.last_read_seq)

  const messages = useMemo(() => flatten(thread.data), [thread.data])
  const latestSeq = messages.reduce((max, message) => (message.pending ? max : Math.max(max, message.seq)), 0)
  const timeFormat = useMemo(() => new Intl.DateTimeFormat(language, { hour: 'numeric', minute: '2-digit', timeZone: timezone }), [language, timezone])

  // Keep the edit window ("Edit" disappears after 15 minutes) current.
  useEffect(() => {
    const timer = window.setInterval(() => setNow(Date.now()), 30_000)
    return () => window.clearInterval(timer)
  }, [])

  // Everything shown is read.
  useEffect(() => {
    if (latestSeq > markedRef.current) {
      markedRef.current = latestSeq
      markRead.mutate({ id: conversation.id, seq: latestSeq })
    }
  }, [conversation.id, latestSeq, markRead])

  // Follow new messages when the reader is at the bottom (or just sent one).
  const lastId = messages.at(-1)?.id
  useLayoutEffect(() => {
    const list = listRef.current
    if (!list) return
    const nearBottom = list.scrollHeight - list.scrollTop - list.clientHeight < 160
    const mine = messages.at(-1)?.author?.id === userId
    if (nearBottom || mine || thread.isFetchedAfterMount) list.scrollTop = list.scrollHeight
    // Only when the newest message changes, not when older pages load.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [lastId])

  const dayLabel = (day: string) =>
    day === today ? t('today') : day === addDays(today, -1) ? t('yesterday') : formatDay(day, language, { weekday: 'long', month: 'long', day: 'numeric' })

  const sendBody = (body: string, clientId = newClientId()) => send.mutate({ body, clientId })

  return (
    <div className="flex h-full min-h-0 flex-col">
      {header}

      <div ref={listRef} className="min-h-0 flex-1 overflow-y-auto px-4 py-3" aria-live="polite" aria-relevant="additions">
        {thread.isPending && (
          <div className="flex justify-center p-10">
            <Spinner className="size-6 text-brand-600" />
          </div>
        )}
        {thread.error && <Alert>{errorMessage(thread.error, t('loadFailed'))}</Alert>}
        {thread.hasNextPage && (
          <div className="flex justify-center pb-2">
            <Button variant="outline" className="h-8 px-3 text-xs" loading={thread.isFetchingNextPage} onClick={() => void thread.fetchNextPage()}>
              {t('loadEarlier')}
            </Button>
          </div>
        )}
        {thread.isSuccess && messages.length === 0 && (
          <p className="p-10 text-center text-sm text-slate-500">{conversation.kind === 'channel' ? t('emptyChannel', { name: conversation.name }) : t('emptyDirect', { name: conversation.name })}</p>
        )}

        {byDay(messages, timezone).map((group) => (
          <section key={group.day} aria-label={dayLabel(group.day)}>
            <div className="my-3 flex items-center gap-3 text-[11px] font-medium text-slate-400" aria-hidden="true">
              <span className="h-px flex-1 bg-slate-100" />
              {dayLabel(group.day)}
              <span className="h-px flex-1 bg-slate-100" />
            </div>
            <ul>
              {group.messages.map((message, index) => {
                const previous = group.messages[index - 1]
                const continued =
                  !!previous &&
                  previous.author?.id === message.author?.id &&
                  !previous.deleted &&
                  new Date(message.created_at).getTime() - new Date(previous.created_at).getTime() < GROUP_MS

                return (
                  <MessageItem
                    key={message.client_id ?? message.id}
                    message={message}
                    mine={message.author?.id === userId}
                    canModerate={canModerate}
                    continued={continued}
                    now={now}
                    time={timeFormat.format(new Date(message.created_at))}
                    onEdit={(body) => edit.mutate({ id: message.id, body })}
                    onDelete={() => setDeleting(message)}
                    onRetry={() => message.body && sendBody(message.body, message.client_id ?? undefined)}
                  />
                )
              })}
            </ul>
          </section>
        ))}
        {(edit.error || remove.error) && <Alert className="mt-3">{errorMessage(edit.error ?? remove.error, t('changeFailed'))}</Alert>}
      </div>

      <Composer onSend={(body) => sendBody(body)} placeholder={t('placeholder')} />

      <Modal
        open={deleting !== null}
        onClose={() => setDeleting(null)}
        title={t('deleteTitle')}
        description={deleting?.author?.id === userId ? t('deleteOwn') : t('deleteOther', { name: deleting?.author?.name ?? '' })}
        footer={
          <>
            <Button variant="outline" onClick={() => setDeleting(null)}>
              {t('cancel')}
            </Button>
            <Button
              variant="danger"
              loading={remove.isPending}
              onClick={() => deleting && remove.mutate(deleting.id, { onSettled: () => setDeleting(null) })}
            >
              {t('delete')}
            </Button>
          </>
        }
      >
        {deleting?.body && <p className="rounded-lg bg-slate-50 p-3 text-sm whitespace-pre-wrap text-slate-700">{deleting.body}</p>}
      </Modal>
    </div>
  )
}
