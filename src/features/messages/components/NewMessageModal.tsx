import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Alert } from '@/components/ui/Alert'
import { Avatar } from '@/components/ui/Avatar'
import { Input } from '@/components/ui/Input'
import { Modal } from '@/components/ui/Modal'
import { Spinner } from '@/components/ui/Spinner'
import { errorMessage } from '@/features/auth/utils/serverErrors'
import { usePeople, useStartDirect } from '../api/messagesApi'
import type { Conversation } from '../types'

/** Pick a member to write to (opens the existing conversation if there is one). */
export function NewMessageModal({ onClose, onOpened }: { onClose: () => void; onOpened: (conversation: Conversation) => void }) {
  const { t } = useTranslation('messages')
  const [search, setSearch] = useState('')
  const people = usePeople(search.trim(), true)
  const start = useStartDirect()

  return (
    <Modal open onClose={onClose} title={t('newMessage')} description={t('newMessageHint')} className="max-w-md">
      <label htmlFor="people-search" className="sr-only">
        {t('searchPeople')}
      </label>
      <Input id="people-search" autoFocus placeholder={t('searchPeople')} value={search} onChange={(event) => setSearch(event.target.value)} />
      {start.error && <Alert className="mt-3">{errorMessage(start.error, t('startFailed'))}</Alert>}
      <div className="mt-3 max-h-80 overflow-y-auto">
        {people.isPending ? (
          <div className="flex justify-center p-6">
            <Spinner className="size-5 text-brand-600" />
          </div>
        ) : people.data?.length === 0 ? (
          <p className="p-6 text-center text-sm text-slate-500">{t('noPeople')}</p>
        ) : (
          <ul className="divide-y divide-slate-100">
            {people.data?.map((person) => (
              <li key={person.id}>
                <button
                  type="button"
                  disabled={start.isPending}
                  onClick={() => start.mutate(person.id, { onSuccess: onOpened })}
                  className="flex w-full items-center gap-3 px-2 py-2.5 text-start hover:bg-slate-50 disabled:opacity-60"
                >
                  <Avatar name={person.name} />
                  <span className="min-w-0">
                    <span className="block truncate text-sm font-medium">{person.name}</span>
                    <span className="block truncate text-xs text-slate-500">{[person.role && t(`roles.${person.role}`), person.team].filter(Boolean).join(' · ')}</span>
                  </span>
                </button>
              </li>
            ))}
          </ul>
        )}
      </div>
    </Modal>
  )
}
