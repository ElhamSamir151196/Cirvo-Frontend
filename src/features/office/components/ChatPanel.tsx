import { useEffect, useRef, useState, type FormEvent } from 'react'
import { useTranslation } from 'react-i18next'
import { Icon } from '@/components/ui/Icon'
import { cn } from '@/lib/utils/cn'
import { MAX_CHAT_LENGTH, type ChatMessage, type ChatRefusal } from '../types'

interface ChatPanelProps {
  roomName: string
  messages: ChatMessage[]
  you: string | null
  refusal: ChatRefusal | null
  /** False when it couldn't be sent (offline): the text stays in the box. */
  onSend: (text: string) => boolean
  onClose: () => void
}

/** Messages with the people in your room. Live only: nothing is saved, and newcomers don't see earlier ones. */
export function ChatPanel({ roomName, messages, you, refusal, onSend, onClose }: ChatPanelProps) {
  const { t, i18n } = useTranslation('office')
  const [text, setText] = useState('')
  const list = useRef<HTMLUListElement>(null)
  const input = useRef<HTMLInputElement>(null)
  const time = new Intl.DateTimeFormat(i18n.resolvedLanguage, { timeStyle: 'short' })

  useEffect(() => input.current?.focus(), [])
  useEffect(() => {
    if (list.current) list.current.scrollTop = list.current.scrollHeight
  }, [messages.length])

  const submit = (event: FormEvent) => {
    event.preventDefault()
    if (text.trim() && onSend(text.trim())) setText('')
  }

  return (
    <section
      className="absolute end-4 top-20 bottom-20 z-10 flex w-72 max-w-[calc(100%-2rem)] flex-col rounded-xl bg-slate-900/95 text-white shadow-lg backdrop-blur"
      aria-label={t('chat.title', { room: roomName })}
      data-testid="room-chat"
      onKeyDown={(event) => event.key === 'Escape' && onClose()}
    >
      <header className="flex items-center justify-between gap-2 border-b border-white/10 px-3 py-2">
        <h2 className="truncate text-sm font-semibold">{t('chat.title', { room: roomName })}</h2>
        <button type="button" onClick={onClose} aria-label={t('chat.close')} className="rounded p-1 hover:bg-white/10">
          <Icon name="close" className="size-4" />
        </button>
      </header>
      <p className="px-3 pt-2 text-[11px] text-white/60">{t('chat.hint')}</p>
      <ul ref={list} role="log" aria-label={t('chat.messages')} className="relative min-h-0 flex-1 space-y-2 overflow-y-auto p-3">
        {messages.map((message) => (
          <li key={message.id} className={cn('w-fit max-w-[90%] rounded-lg px-2.5 py-1.5', message.from === you ? 'ms-auto bg-brand-purple' : 'bg-white/10')}>
            <p className="text-[11px] text-white/70">
              {message.from === you ? t('chat.you') : message.name} · {time.format(message.at)}
            </p>
            <p className="text-sm break-words whitespace-pre-wrap" dir="auto">
              {message.text}
            </p>
          </li>
        ))}
      </ul>
      {refusal && (
        <p role="alert" className="px-3 pb-2 text-xs text-amber-300">
          {t(`chat.refused.${refusal}`)}
        </p>
      )}
      <form onSubmit={submit} className="flex gap-2 border-t border-white/10 p-2">
        <input
          ref={input}
          value={text}
          onChange={(event) => setText(event.target.value)}
          maxLength={MAX_CHAT_LENGTH}
          dir="auto"
          autoComplete="off"
          aria-label={t('chat.placeholder')}
          placeholder={t('chat.placeholder')}
          className="h-9 min-w-0 flex-1 rounded-lg bg-white/10 px-3 text-sm placeholder:text-white/50 focus:outline-2 focus:outline-brand-purple"
        />
        <button type="submit" disabled={!text.trim()} className="h-9 rounded-lg bg-brand-purple px-3 text-xs font-semibold disabled:opacity-50">
          {t('chat.send')}
        </button>
      </form>
    </section>
  )
}
