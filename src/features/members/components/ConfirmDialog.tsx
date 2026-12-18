import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Alert } from '@/components/ui/Alert'
import { Button } from '@/components/ui/Button'
import { Modal } from '@/components/ui/Modal'

interface ConfirmDialogProps {
  open: boolean
  title: string
  body: string
  danger?: boolean
  withReason?: boolean
  pending?: boolean
  error?: string | null
  onConfirm: (reason?: string) => void
  onClose: () => void
}

/** Confirmation for sensitive member actions; the optional reason ends up in the audit log. */
export function ConfirmDialog({ open, title, body, danger, withReason, pending, error, onConfirm, onClose }: ConfirmDialogProps) {
  const { t } = useTranslation('members')
  const [reason, setReason] = useState('')

  const close = () => {
    setReason('')
    onClose()
  }

  return (
    <Modal
      open={open}
      onClose={close}
      title={title}
      description={body}
      footer={
        <>
          <Button variant="outline" onClick={close}>
            {t('confirm.cancel')}
          </Button>
          <Button variant={danger ? 'danger' : 'primary'} loading={pending} onClick={() => onConfirm(reason.trim() || undefined)}>
            {t('confirm.confirm')}
          </Button>
        </>
      }
    >
      {withReason && (
        <div className="space-y-1.5">
          <label htmlFor="confirm-reason" className="block text-xs font-semibold text-slate-800">
            {t('confirm.reason')}
          </label>
          <textarea
            id="confirm-reason"
            rows={2}
            maxLength={500}
            value={reason}
            onChange={(event) => setReason(event.target.value)}
            className="w-full rounded-md border border-field-border px-3 py-2 text-sm focus:border-brand-purple focus:outline-none focus:ring-2 focus:ring-brand-purple/30"
          />
        </div>
      )}
      {error && <Alert>{error}</Alert>}
    </Modal>
  )
}
