import { useState, type FormEvent } from 'react'
import { useTranslation } from 'react-i18next'
import { Alert } from '@/components/ui/Alert'
import { Button } from '@/components/ui/Button'
import { FormField } from '@/components/ui/FormField'
import { Input } from '@/components/ui/Input'
import { Modal } from '@/components/ui/Modal'
import { Select } from '@/components/ui/Select'
import { Spinner } from '@/components/ui/Spinner'
import { errorMessage, validationMessage } from '@/features/auth/utils/serverErrors'
import { formatTime } from '@/features/schedules/utils/dates'
import { useAdjustAttendance, useAttendanceRecord, useDecideRequest } from '../api/attendanceApi'
import { ADJUSTABLE_STATUSES, type AdjustForm, type AttendanceRecord, type AttendanceStatus } from '../types'
import { formatDuration } from '../utils/format'
import { ReasonField } from './ReasonField'
import { RecordStatus } from './StatusBadge'

/**
 * "Adjust": an admin corrects the status, the first join or the connected time, always with a reason
 * (SRS §5.3). A mentor's pending edit request is shown on top and can be approved or rejected here.
 */
export function AdjustModal({ record, onClose }: { record: AttendanceRecord; onClose: () => void }) {
  const { t, i18n } = useTranslation('attendance')
  const language = i18n.resolvedLanguage ?? 'en'
  const details = useAttendanceRecord(record.id)
  const current = details.data ?? record
  const adjust = useAdjustAttendance()
  const decide = useDecideRequest()

  const [status, setStatus] = useState('')
  const [firstJoin, setFirstJoin] = useState('')
  const [connected, setConnected] = useState('')
  const [reason, setReason] = useState('')
  const [localError, setLocalError] = useState<string | null>(null)

  const submit = (event: FormEvent) => {
    event.preventDefault()
    setLocalError(null)

    const form: AdjustForm = { reason: reason.trim() }
    if (status) form.status = status as AttendanceStatus
    if (firstJoin) form.first_join = firstJoin
    if (connected !== '') form.connected_minutes = Number(connected)

    if (!form.status && form.first_join === undefined && form.connected_minutes === undefined) {
      setLocalError(t('adjust.nothing'))

      return
    }
    adjust.mutate({ id: record.id, form }, { onSuccess: onClose })
  }

  const request = current.pending_request
  const busy = adjust.isPending || decide.isPending
  const error = adjust.error ?? decide.error

  return (
    <Modal
      open
      onClose={onClose}
      title={t('adjust.title', { name: record.member.name })}
      description={`${record.session.title} · ${formatTime(record.session.start_time, language)} – ${formatTime(record.session.end_time, language)}`}
      className="max-w-lg"
      footer={
        <>
          <Button variant="outline" onClick={onClose}>
            {t('adjust.cancel')}
          </Button>
          <Button type="submit" form="adjust-form" loading={adjust.isPending} disabled={busy}>
            {t('adjust.save')}
          </Button>
        </>
      }
    >
      <dl className="grid grid-cols-3 gap-3 rounded-xl bg-slate-50 p-3 text-xs">
        <div>
          <dt className="text-slate-500">{t('columns.status')}</dt>
          <dd className="mt-1">
            <RecordStatus record={current} />
          </dd>
        </div>
        <div>
          <dt className="text-slate-500">{t('columns.firstJoin')}</dt>
          <dd className="mt-1 font-medium">{current.first_join ? formatTime(current.first_join, language) : '—'}</dd>
        </div>
        <div>
          <dt className="text-slate-500">{t('columns.connected')}</dt>
          <dd className="mt-1 font-medium">{formatDuration(current.connected_minutes)}</dd>
        </div>
        <div>
          <dt className="text-slate-500">{t('columns.disconnects')}</dt>
          <dd className="mt-1 font-medium">{current.disconnects}</dd>
        </div>
        <div>
          <dt className="text-slate-500">{t('details.breaks')}</dt>
          <dd className="mt-1 font-medium">{formatDuration(current.break_minutes)}</dd>
        </div>
        <div>
          <dt className="text-slate-500">{t('details.idle')}</dt>
          <dd className="mt-1 font-medium">{formatDuration(current.idle_minutes)}</dd>
        </div>
      </dl>

      {current.review_reason === 'repeated_disconnects' && <p className="mt-3 text-xs text-violet-700">{t('details.repeatedDisconnects')}</p>}

      {request && (
        <div className="mt-4 rounded-xl border border-violet-200 bg-violet-50 p-3 text-sm" data-testid="pending-request">
          <p className="font-medium text-violet-900">
            {t('request.from', { name: request.requested_by ?? '—' })}
            {request.requested_status && ` · ${t(`status.${request.requested_status}`)}`}
          </p>
          <p className="mt-1 text-violet-800">“{request.reason}”</p>
          <div className="mt-3 flex gap-2">
            <Button className="h-8 px-3 text-xs" disabled={busy} onClick={() => decide.mutate({ id: request.id, decision: 'approve' }, { onSuccess: onClose })}>
              {t('request.approve')}
            </Button>
            <Button variant="outline" className="h-8 px-3 text-xs" disabled={busy} onClick={() => decide.mutate({ id: request.id, decision: 'reject' }, { onSuccess: onClose })}>
              {t('request.reject')}
            </Button>
          </div>
        </div>
      )}

      <form id="adjust-form" onSubmit={submit} className="mt-4 space-y-4" noValidate>
        <div className="grid gap-4 sm:grid-cols-3">
          <FormField id="adjust-status" label={t('adjust.status')} error={validationMessage(adjust.error, 'status')}>
            <Select
              id="adjust-status"
              value={status}
              onChange={(event) => setStatus(event.target.value)}
              placeholder={t('adjust.keep')}
              options={ADJUSTABLE_STATUSES.map((value) => ({ value, label: t(`status.${value}`) }))}
            />
          </FormField>
          <FormField id="adjust-first-join" label={t('adjust.firstJoin')} error={validationMessage(adjust.error, 'first_join')}>
            <Input id="adjust-first-join" type="time" value={firstJoin} onChange={(event) => setFirstJoin(event.target.value)} />
          </FormField>
          <FormField id="adjust-connected" label={t('adjust.connected')} error={validationMessage(adjust.error, 'connected_minutes')}>
            <Input id="adjust-connected" type="number" min={0} max={1440} inputMode="numeric" value={connected} onChange={(event) => setConnected(event.target.value)} />
          </FormField>
        </div>
        <ReasonField id="adjust-reason" value={reason} onChange={setReason} error={validationMessage(adjust.error, 'reason')} />
        <p className="text-xs text-slate-500">{t('adjust.audited')}</p>
        {localError && <Alert>{localError}</Alert>}
        {error && !validationMessage(error, 'reason') && !validationMessage(error, 'status') && <Alert>{errorMessage(error, '')}</Alert>}
      </form>

      {details.isPending && (
        <div className="mt-4 flex justify-center">
          <Spinner className="size-5 text-brand-600" />
        </div>
      )}
      {!!current.adjustments?.length && (
        <section className="mt-5">
          <h3 className="text-xs font-semibold text-slate-800">{t('adjust.history')}</h3>
          <ul className="mt-2 space-y-2">
            {current.adjustments.map((adjustment) => (
              <li key={adjustment.id} className="rounded-lg border border-slate-200 p-2.5 text-xs">
                <p className="font-medium">
                  {t(`status.${adjustment.before.status as AttendanceStatus}`)} → {t(`status.${adjustment.after.status as AttendanceStatus}`)}
                  <span className="ms-2 font-normal text-slate-500">
                    {adjustment.actor} · {new Date(adjustment.created_at).toLocaleString(language)}
                  </span>
                </p>
                <p className="mt-1 text-slate-600">{adjustment.reason}</p>
              </li>
            ))}
          </ul>
        </section>
      )}
    </Modal>
  )
}
