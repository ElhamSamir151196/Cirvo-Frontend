import { useState, type FormEvent } from 'react'
import { useTranslation } from 'react-i18next'
import { Alert } from '@/components/ui/Alert'
import { Button } from '@/components/ui/Button'
import { FormField } from '@/components/ui/FormField'
import { Modal } from '@/components/ui/Modal'
import { Select } from '@/components/ui/Select'
import { errorMessage, validationMessage } from '@/features/auth/utils/serverErrors'
import { useRequestEdit } from '../api/attendanceApi'
import { ADJUSTABLE_STATUSES, type AttendanceRecord, type AttendanceStatus } from '../types'
import { ReasonField } from './ReasonField'

/** Mentors can't change attendance: they ask an admin, with a reason ("Request edit"). */
export function RequestEditModal({ record, onClose }: { record: AttendanceRecord; onClose: () => void }) {
  const { t } = useTranslation('attendance')
  const request = useRequestEdit()
  const [status, setStatus] = useState('')
  const [reason, setReason] = useState('')

  const submit = (event: FormEvent) => {
    event.preventDefault()
    request.mutate({ id: record.id, reason: reason.trim(), status: (status || undefined) as AttendanceStatus | undefined }, { onSuccess: onClose })
  }

  const reasonError = validationMessage(request.error, 'reason')

  return (
    <Modal
      open
      onClose={onClose}
      title={t('request.title', { name: record.member.name })}
      description={t('request.description')}
      footer={
        <>
          <Button variant="outline" onClick={onClose}>
            {t('adjust.cancel')}
          </Button>
          <Button type="submit" form="request-form" loading={request.isPending}>
            {t('request.send')}
          </Button>
        </>
      }
    >
      <form id="request-form" onSubmit={submit} className="space-y-4" noValidate>
        <FormField id="request-status" label={t('request.status')}>
          <Select
            id="request-status"
            value={status}
            onChange={(event) => setStatus(event.target.value)}
            placeholder={t('request.anyStatus')}
            options={ADJUSTABLE_STATUSES.map((value) => ({ value, label: t(`status.${value}`) }))}
          />
        </FormField>
        <ReasonField id="request-reason" value={reason} onChange={setReason} error={reasonError} />
        {request.error && !reasonError && <Alert>{errorMessage(request.error, '')}</Alert>}
      </form>
    </Modal>
  )
}
