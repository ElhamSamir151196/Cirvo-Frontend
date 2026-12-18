import { useState, type FormEvent, type KeyboardEvent } from 'react'
import { useTranslation } from 'react-i18next'
import { Button } from '@/components/ui/Button'

export const MAX_MESSAGE_LENGTH = 4000

/** "Write a message" box: Enter sends, Shift+Enter adds a line. */
export function Composer({ onSend, placeholder, disabled = false }: { onSend: (body: string) => void; placeholder: string; disabled?: boolean }) {
  const { t } = useTranslation('messages')
  const [body, setBody] = useState('')
  const text = body.trim()

  const send = (event?: FormEvent) => {
    event?.preventDefault()
    if (!text || disabled) return
    onSend(text)
    setBody('')
  }

  const onKeyDown = (event: KeyboardEvent<HTMLTextAreaElement>) => {
    if (event.key === 'Enter' && !event.shiftKey && !event.nativeEvent.isComposing) {
      event.preventDefault()
      send()
    }
  }

  return (
    <form onSubmit={send} className="flex items-end gap-2 border-t border-slate-100 p-3">
      <label htmlFor="message-body" className="sr-only">
        {placeholder}
      </label>
      <textarea
        id="message-body"
        dir="auto"
        rows={1}
        value={body}
        maxLength={MAX_MESSAGE_LENGTH}
        onChange={(event) => setBody(event.target.value)}
        onKeyDown={onKeyDown}
        placeholder={placeholder}
        className="max-h-40 min-h-10 flex-1 resize-none rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-sm focus:border-brand-500 focus:bg-white focus:outline-none"
      />
      <Button type="submit" disabled={!text || disabled}>
        {t('send')}
      </Button>
    </form>
  )
}
