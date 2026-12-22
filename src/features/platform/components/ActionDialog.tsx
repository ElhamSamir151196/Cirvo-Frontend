import { useId, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Alert } from '@/components/ui/Alert'
import { Button } from '@/components/ui/Button'
import { Modal } from '@/components/ui/Modal'

interface ActionDialogProps {
  title: string
  body: string
  confirmLabel: string
  danger?: boolean
  /** The API needs a reason (3 characters or more) for rejecting and suspending. */
  withReason?: boolean
  pending: boolean
  error: string | null
  onConfirm: (reason?: string) => void
  onClose: () => void
}

/** Confirmation of a platform action. Mount it only while it is open, so the reason starts empty. */
export function ActionDialog({ title, body, confirmLabel, danger, withReason, pending, error, onConfirm, onClose }: ActionDialogProps) {
  const { t } = useTranslation('platform')
  const [reason, setReason] = useState('')
  const fieldId = useId()
  const formId = useId()

  return (
    <Modal
      open
      onClose={onClose}
      title={title}
      description={body}
      footer={
        <>
          <Button variant="outline" onClick={onClose}>
            {t('dialog.cancel')}
          </Button>
          <Button type="submit" form={formId} variant={danger ? 'danger' : 'primary'} loading={pending} disabled={withReason && reason.trim().length < 3}>
            {confirmLabel}
          </Button>
        </>
      }
    >
      <form
        id={formId}
        className="space-y-3"
        onSubmit={(event) => {
          event.preventDefault()
          onConfirm(withReason ? reason.trim() : undefined)
        }}
      >
        {withReason && (
          <div className="space-y-1.5">
            <label htmlFor={fieldId} className="block text-xs font-semibold text-slate-800">
              {t('dialog.reason')}
            </label>
            <textarea
              id={fieldId}
              rows={3}
              required
              minLength={3}
              maxLength={1000}
              value={reason}
              onChange={(event) => setReason(event.target.value)}
              className="w-full rounded-md border border-field-border px-3 py-2 text-sm focus:border-brand-purple focus:outline-none focus:ring-2 focus:ring-brand-purple/30"
            />
          </div>
        )}
        {error && <Alert>{error}</Alert>}
      </form>
    </Modal>
  )
}
