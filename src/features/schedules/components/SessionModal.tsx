import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Alert } from '@/components/ui/Alert'
import { Button } from '@/components/ui/Button'
import { FormField } from '@/components/ui/FormField'
import { Input } from '@/components/ui/Input'
import { Modal } from '@/components/ui/Modal'
import { errorMessage } from '@/features/auth/utils/serverErrors'
import { useChangeSession, useDeleteSchedule } from '../api/schedulesApi'
import type { ScheduledSession } from '../types'
import { SessionDetails } from './SessionDetails'

type Step = 'details' | 'cancel' | 'delete'

interface SessionModalProps {
  session: ScheduledSession
  today: string
  onClose: () => void
  onEdit: (scheduleId: string) => void
}

/** Admin view of one calendar block: details, cancel / restore this session, edit or delete its schedule. */
export function SessionModal({ session, today, onClose, onEdit }: SessionModalProps) {
  const { t } = useTranslation('schedules')
  const change = useChangeSession()
  const remove = useDeleteSchedule()
  const [step, setStep] = useState<Step>('details')
  const [reason, setReason] = useState('')
  const upcoming = session.phase === 'upcoming' || session.phase === 'cancelled'
  const error = change.error ?? remove.error

  const footer =
    step === 'cancel' ? (
      <>
        <Button variant="outline" onClick={() => setStep('details')}>
          {t('back')}
        </Button>
        <Button variant="danger" loading={change.isPending} onClick={() => change.mutate({ id: session.id, action: 'cancel', reason }, { onSuccess: onClose })}>
          {t('session.confirmCancel')}
        </Button>
      </>
    ) : step === 'delete' ? (
      <>
        <Button variant="outline" onClick={() => setStep('details')}>
          {t('back')}
        </Button>
        <Button variant="danger" loading={remove.isPending} onClick={() => remove.mutate(session.schedule_id, { onSuccess: onClose })}>
          {t('session.confirmDelete')}
        </Button>
      </>
    ) : (
      <>
        <Button variant="ghost" className="me-auto text-red-600" onClick={() => setStep('delete')}>
          {t('session.deleteSchedule')}
        </Button>
        {upcoming &&
          (session.status === 'cancelled' ? (
            <Button variant="outline" loading={change.isPending} onClick={() => change.mutate({ id: session.id, action: 'restore' }, { onSuccess: onClose })}>
              {t('session.restore')}
            </Button>
          ) : (
            <Button variant="outline" onClick={() => setStep('cancel')}>
              {t('session.cancel')}
            </Button>
          ))}
        <Button onClick={() => onEdit(session.schedule_id)}>{t('session.edit')}</Button>
      </>
    )

  return (
    <Modal open onClose={onClose} title={session.title} footer={footer}>
      {step === 'details' && <SessionDetails session={session} today={today} />}
      {step === 'cancel' && (
        <div className="space-y-3">
          <p className="text-sm text-slate-600">{t('session.cancelBody')}</p>
          <FormField id="cancel-reason" label={t('session.reason')}>
            <Input id="cancel-reason" value={reason} maxLength={500} onChange={(event) => setReason(event.target.value)} autoFocus />
          </FormField>
        </div>
      )}
      {step === 'delete' && <p className="text-sm text-slate-600">{t('session.deleteBody')}</p>}
      {error && <Alert>{errorMessage(error, '')}</Alert>}
    </Modal>
  )
}
