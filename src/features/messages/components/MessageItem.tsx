import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Avatar } from '@/components/ui/Avatar'
import { Button } from '@/components/ui/Button'
import { cn } from '@/lib/utils/cn'
import type { Message } from '../types'
import { MAX_MESSAGE_LENGTH } from './Composer'

/** Authors may edit for 15 minutes (the server checks too). */
const EDIT_MS = 15 * 60_000

interface MessageItemProps {
  message: Message
  mine: boolean
  canModerate: boolean
  time: string
  /** Same author as the message before, within a few minutes: no name and avatar again. */
  continued: boolean
  now: number
  onEdit: (body: string) => void
  onDelete: () => void
  onRetry: () => void
}

/** One message: others on the start side with avatar and name, mine on the end side in blue (as designed). */
export function MessageItem({ message, mine, canModerate, time, continued, now, onEdit, onDelete, onRetry }: MessageItemProps) {
  const { t } = useTranslation('messages')
  const [editing, setEditing] = useState(false)
  const [draft, setDraft] = useState(message.body ?? '')
  const editable = mine && !message.deleted && !message.pending && now - new Date(message.created_at).getTime() < EDIT_MS
  const deletable = !message.deleted && !message.pending && (mine || canModerate)

  const save = () => {
    const body = draft.trim()
    if (body && body !== message.body) onEdit(body)
    setEditing(false)
  }

  const bubble = message.deleted ? (
    <p className="rounded-2xl border border-dashed border-slate-200 px-3 py-2 text-sm text-slate-400 italic">{t('deleted')}</p>
  ) : editing ? (
    <div className="w-full max-w-md space-y-2">
      <label htmlFor={`edit-${message.id}`} className="sr-only">
        {t('editLabel')}
      </label>
      <textarea
        id={`edit-${message.id}`}
        dir="auto"
        value={draft}
        maxLength={MAX_MESSAGE_LENGTH}
        onChange={(event) => setDraft(event.target.value)}
        className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm focus:border-brand-500 focus:outline-none"
        rows={2}
      />
      <div className="flex justify-end gap-2">
        <Button variant="outline" className="h-8 px-3 text-xs" onClick={() => setEditing(false)}>
          {t('cancel')}
        </Button>
        <Button className="h-8 px-3 text-xs" onClick={save}>
          {t('save')}
        </Button>
      </div>
    </div>
  ) : (
    <p
      dir="auto"
      className={cn(
        'rounded-2xl px-3 py-2 text-sm break-words whitespace-pre-wrap',
        mine ? 'bg-blue-500 text-white' : 'bg-slate-100 text-slate-800',
        message.pending === 'sending' && 'opacity-60',
        message.pending === 'failed' && 'bg-red-50 text-red-800 ring-1 ring-red-200',
      )}
    >
      {message.body}
    </p>
  )

  return (
    <li className={cn('group flex gap-2', mine ? 'flex-row-reverse' : 'flex-row', continued ? 'mt-1' : 'mt-4')} data-testid="message">
      {!mine && (continued ? <span className="w-8 shrink-0" aria-hidden="true" /> : <Avatar name={message.author?.name ?? '?'} />)}
      <div className={cn('flex max-w-[75%] flex-col gap-1', mine ? 'items-end' : 'items-start')}>
        {!continued && (
          <p className="flex items-center gap-2 text-xs text-slate-500">
            <time dateTime={message.created_at}>{time}</time>
            {!mine && <span className="font-semibold text-slate-700">{message.author?.name ?? t('formerMember')}</span>}
          </p>
        )}
        {bubble}
        <div className="flex items-center gap-2 text-[11px] text-slate-400">
          {message.edited_at && !message.deleted && <span>{t('edited')}</span>}
          {message.pending === 'sending' && <span>{t('sending')}</span>}
          {message.pending === 'failed' && (
            <span className="text-red-600">
              {t('failed')}{' '}
              <button type="button" className="font-medium underline" onClick={onRetry}>
                {t('retry')}
              </button>
            </span>
          )}
          {!editing && (editable || deletable) && (
            <span className="flex gap-2 opacity-0 transition group-focus-within:opacity-100 group-hover:opacity-100">
              {editable && (
                <button type="button" className="hover:text-slate-700" onClick={() => setEditing(true)} aria-label={t('editMessage')}>
                  {t('edit')}
                </button>
              )}
              {deletable && (
                <button type="button" className="hover:text-red-600" onClick={onDelete} aria-label={t('deleteMessage')}>
                  {t('delete')}
                </button>
              )}
            </span>
          )}
        </div>
      </div>
    </li>
  )
}
