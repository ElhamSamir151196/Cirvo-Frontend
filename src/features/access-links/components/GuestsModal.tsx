import { useTranslation } from 'react-i18next'
import { Alert } from '@/components/ui/Alert'
import { Avatar } from '@/components/ui/Avatar'
import { Badge } from '@/components/ui/Badge'
import { Button } from '@/components/ui/Button'
import { Modal } from '@/components/ui/Modal'
import { errorMessage } from '@/features/auth/utils/serverErrors'
import { useDecideGuest, useLinkGuests } from '../api/accessLinksApi'
import type { AccessLink } from '../types'

const statusTone = { pending: 'warning', approved: 'success', denied: 'neutral' } as const

/** Host approval: guests who used a guest link, waiting ones first. */
export function GuestsModal({ link, onClose }: { link: AccessLink; onClose: () => void }) {
  const { t } = useTranslation('links')
  const guests = useLinkGuests(link.id)
  const decide = useDecideGuest()

  return (
    <Modal open onClose={onClose} title={t('guests.title', { name: link.name })} description={t('guests.description')} footer={<Button variant="outline" onClick={onClose}>{t('done')}</Button>}>
      {guests.data?.length === 0 && <p className="text-sm text-slate-500">{t('guests.empty')}</p>}
      <ul className="max-h-80 divide-y divide-slate-100 overflow-y-auto">
        {guests.data?.map((guest) => (
          <li key={guest.id} className="flex items-center gap-3 py-2.5">
            <Avatar name={guest.display_name} className="size-8 text-xs" />
            <span className="flex-1">
              <span className="block text-sm font-medium">{guest.display_name}</span>
              {guest.status === 'approved' && !guest.is_inside ? (
                <Badge>{t('guests.status.away')}</Badge>
              ) : (
                <Badge tone={statusTone[guest.status]}>{t(`guests.status.${guest.status}`)}</Badge>
              )}
            </span>
            {guest.status === 'pending' && (
              <>
                <Button variant="outline" className="h-8 px-3 text-xs" onClick={() => decide.mutate({ link: link.id, guest: guest.id, decision: 'deny' }, { onSuccess: () => void guests.refetch() })}>
                  {t('guests.deny')}
                </Button>
                <Button className="h-8 px-3 text-xs" onClick={() => decide.mutate({ link: link.id, guest: guest.id, decision: 'approve' }, { onSuccess: () => void guests.refetch() })}>
                  {t('guests.approve')}
                </Button>
              </>
            )}
          </li>
        ))}
      </ul>
      {decide.error && <Alert>{errorMessage(decide.error, '')}</Alert>}
    </Modal>
  )
}
