import { useState, type FormEvent } from 'react'
import { useTranslation } from 'react-i18next'
import { Alert } from '@/components/ui/Alert'
import { Button } from '@/components/ui/Button'
import { FormField } from '@/components/ui/FormField'
import { Input } from '@/components/ui/Input'
import { Modal } from '@/components/ui/Modal'
import { Select } from '@/components/ui/Select'
import { errorMessage, validationMessage } from '@/features/auth/utils/serverErrors'
import { cn } from '@/lib/utils/cn'
import { useCreateReportSchedule, useDeleteReportSchedule, useReportSchedules, useSendReportNow } from '../api/reportsApi'
import type { ReportPeriod } from '../types'

const FREQUENCIES: ReportPeriod[] = ['daily', 'weekly', 'monthly']

const formatMoment = (iso: string, language: string) =>
  new Intl.DateTimeFormat(language, { dateStyle: 'medium', timeStyle: 'short' }).format(new Date(iso))

/** "Email schedule": send this report automatically, plus the active schedules and recent sends. */
export function EmailScheduleModal({ initialFrequency, onClose }: { initialFrequency: ReportPeriod; onClose: () => void }) {
  const { t, i18n } = useTranslation('reports')
  const language = i18n.resolvedLanguage ?? 'en'
  const [frequency, setFrequency] = useState<ReportPeriod>(initialFrequency)
  const [recipients, setRecipients] = useState('')
  const [saved, setSaved] = useState(false)
  const schedules = useReportSchedules()
  const create = useCreateReportSchedule()
  const remove = useDeleteReportSchedule()
  const sendNow = useSendReportNow()

  const recipientsError = validationMessage(create.error, 'recipients') ?? validationMessage(create.error, 'recipients.0')

  const submit = (event: FormEvent) => {
    event.preventDefault()
    setSaved(false)
    create.mutate(
      { frequency, recipients },
      {
        onSuccess: () => {
          setRecipients('')
          setSaved(true)
        },
      },
    )
  }

  return (
    <Modal
      open
      onClose={onClose}
      title={t('schedule.title')}
      description={t('schedule.subtitle')}
      className="max-w-lg"
      footer={
        <>
          <Button variant="outline" onClick={onClose}>
            {t('schedule.close')}
          </Button>
          <Button type="submit" form="report-schedule-form" loading={create.isPending}>
            {t('schedule.submit')}
          </Button>
        </>
      }
    >
      <form id="report-schedule-form" className="space-y-4" onSubmit={submit} noValidate>
        {saved && <Alert tone="success">{t('schedule.saved')}</Alert>}
        {create.error && !recipientsError && <Alert>{errorMessage(create.error, t('schedule.failed'))}</Alert>}

        <FormField id="report-frequency" label={t('schedule.frequency')}>
          <Select
            id="report-frequency"
            value={frequency}
            onChange={(event) => setFrequency(event.target.value as ReportPeriod)}
            options={FREQUENCIES.map((value) => ({ value, label: t(`schedule.frequencies.${value}`) }))}
          />
        </FormField>
        <FormField id="report-recipients" label={t('schedule.recipients')} error={recipientsError}>
          <Input
            id="report-recipients"
            type="text"
            inputMode="email"
            placeholder="ops@company.com, mona@company.com"
            value={recipients}
            onChange={(event) => setRecipients(event.target.value)}
            aria-invalid={!!recipientsError}
          />
        </FormField>
        <p className="text-xs text-slate-500">{t('schedule.hint')}</p>
      </form>

      {!!schedules.data?.schedules.length && (
        <section className="mt-6 space-y-2">
          <h3 className="text-sm font-semibold text-slate-800">{t('schedule.active')}</h3>
          {sendNow.data?.status === 'sent' && <Alert tone="success">{t('schedule.sentNow', { recipients: sendNow.data.recipients.join(', ') })}</Alert>}
          {sendNow.data?.status === 'failed' && <Alert>{t('schedule.sendNowFailed', { error: sendNow.data.error ?? '' })}</Alert>}
          {sendNow.error && <Alert>{errorMessage(sendNow.error, t('schedule.sendNowError'))}</Alert>}
          <ul className="divide-y divide-slate-100 rounded-xl border border-slate-200">
            {schedules.data.schedules.map((schedule) => (
              <li key={schedule.id} className="flex items-center justify-between gap-3 px-3 py-2.5 text-sm" data-testid="report-schedule">
                <div className="min-w-0">
                  <p className="font-medium">{t(`schedule.frequencies.${schedule.frequency}`)}</p>
                  <p className="truncate text-xs text-slate-500">{schedule.recipients.join(', ')}</p>
                  <p className="text-xs text-slate-500">{t('schedule.nextRun', { when: formatMoment(schedule.next_run_at, language) })}</p>
                </div>
                <div className="flex shrink-0 items-center gap-1">
                  <Button
                    variant="outline"
                    className="h-8 px-3 text-xs"
                    loading={sendNow.isPending && sendNow.variables === schedule.id}
                    disabled={sendNow.isPending}
                    onClick={() => sendNow.mutate(schedule.id)}
                    aria-label={t('schedule.sendNowLabel', { frequency: t(`schedule.frequencies.${schedule.frequency}`) })}
                  >
                    {t('schedule.sendNow')}
                  </Button>
                  <Button
                    variant="ghost"
                    className="h-8 px-3 text-xs text-red-600"
                    loading={remove.isPending && remove.variables === schedule.id}
                    onClick={() => remove.mutate(schedule.id)}
                    aria-label={t('schedule.removeLabel', { frequency: t(`schedule.frequencies.${schedule.frequency}`) })}
                  >
                    {t('schedule.remove')}
                  </Button>
                </div>
              </li>
            ))}
          </ul>
        </section>
      )}

      {!!schedules.data?.deliveries.length && (
        <section className="mt-5 space-y-2">
          <h3 className="text-sm font-semibold text-slate-800">{t('schedule.deliveries')}</h3>
          <ul className="space-y-1.5 text-xs">
            {schedules.data.deliveries.slice(0, 5).map((delivery) => (
              <li key={delivery.id} className="flex items-center justify-between gap-3">
                <span className="text-slate-600">
                  {delivery.from === delivery.to ? delivery.from : `${delivery.from} – ${delivery.to}`} · {formatMoment(delivery.created_at, language)}
                </span>
                <span className={cn('rounded-full px-2 py-0.5 font-medium', delivery.status === 'sent' ? 'bg-emerald-50 text-emerald-700' : 'bg-red-50 text-red-700')} title={delivery.error ?? undefined}>
                  {t(`schedule.status.${delivery.status}`)}
                </span>
              </li>
            ))}
          </ul>
        </section>
      )}
    </Modal>
  )
}
