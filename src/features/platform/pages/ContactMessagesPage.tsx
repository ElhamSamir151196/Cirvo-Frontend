import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Alert } from '@/components/ui/Alert'
import { Button } from '@/components/ui/Button'
import { Modal } from '@/components/ui/Modal'
import { errorMessage } from '@/features/auth/utils/serverErrors'
import { useContactMessages, useHandleContactMessage } from '../api/platformApi'
import { Details } from '../components/Details'
import { ListCard, TableHead } from '../components/ListCard'
import { StatusBadge } from '../components/StatusBadge'
import { useFormatDate } from '../hooks/useFormatDate'
import { useListState } from '../hooks/useListState'
import type { ContactMessage } from '../types'

/** Platform operator: messages sent from the public Contact page. */
export function ContactMessagesPage() {
  const { t } = useTranslation('platform')
  const format = useFormatDate()
  const { search, deferredSearch, status, page, set } = useListState()
  const messages = useContactMessages({ search: deferredSearch, status, page })
  const [opened, setOpened] = useState<ContactMessage | null>(null)

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold">{t('contact.title')}</h1>
        <p className="mt-1 text-sm text-slate-500">{t('contact.subtitle')}</p>
      </div>

      <ListCard
        label={t('filterByStatus')}
        statuses={['new', 'handled']}
        status={status}
        search={search}
        searchPlaceholder={t('contact.search')}
        onChange={set}
        query={messages}
        empty={t('contact.empty')}
      >
        <table className="w-full min-w-[46rem] text-sm">
          <TableHead columns={(['sender', 'message', 'status', 'received'] as const).map((column) => t(`columns.${column}`))} />
          <tbody>
            {messages.data?.items.map((message) => (
              <tr key={message.id} className="border-b border-slate-50 last:border-0" data-testid="contact-row">
                <td className="px-4 py-3">
                  <button type="button" onClick={() => setOpened(message)} className="font-semibold text-brand-600 hover:underline">
                    {message.name}
                  </button>
                  <p className="text-xs text-slate-500">{message.organization ?? message.email}</p>
                </td>
                <td className="max-w-md px-4 py-3 text-slate-600">
                  <p className="line-clamp-2" dir="auto">
                    {message.message}
                  </p>
                </td>
                <td className="px-4 py-3">
                  <StatusBadge status={message.status} />
                </td>
                <td className="px-4 py-3 whitespace-nowrap text-slate-500">{format(message.created_at, true)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </ListCard>

      {opened && <MessageDialog message={opened} onClose={() => setOpened(null)} />}
    </div>
  )
}

function MessageDialog({ message, onClose }: { message: ContactMessage; onClose: () => void }) {
  const { t } = useTranslation('platform')
  const format = useFormatDate()
  const handle = useHandleContactMessage()

  return (
    <Modal
      open
      onClose={onClose}
      title={message.name}
      description={message.organization ?? undefined}
      footer={
        <>
          <Button variant="outline" onClick={onClose}>
            {t('dialog.close')}
          </Button>
          {message.status === 'new' && (
            <Button loading={handle.isPending} onClick={() => handle.mutate(message.id, { onSuccess: onClose })}>
              {t('contact.markHandled')}
            </Button>
          )}
        </>
      }
    >
      <p className="text-sm leading-relaxed whitespace-pre-wrap" dir="auto">
        {message.message}
      </p>
      <Details
        rows={[
          {
            label: t('contact.email'),
            value: (
              <a href={`mailto:${message.email}`} dir="ltr" className="text-brand-600 hover:underline">
                {message.email}
              </a>
            ),
          },
          { label: t('columns.phone'), value: message.phone && <span dir="ltr">{message.phone}</span> },
          { label: t('contact.teamSize'), value: <span dir="ltr">{message.team_size}</span> },
          { label: t('columns.received'), value: format(message.created_at, true) },
          ...(message.handled_at ? [{ label: t('contact.handledBy'), value: `${message.handled_by?.name ?? '—'} · ${format(message.handled_at, true)}` }] : []),
        ]}
      />
      {handle.isError && <Alert>{errorMessage(handle.error, '')}</Alert>}
    </Modal>
  )
}
