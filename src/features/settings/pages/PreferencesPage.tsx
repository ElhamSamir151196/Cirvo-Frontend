import { useState, type ReactNode } from 'react'
import { useTranslation } from 'react-i18next'
import { Alert } from '@/components/ui/Alert'
import { Button } from '@/components/ui/Button'
import { FormField } from '@/components/ui/FormField'
import { Input } from '@/components/ui/Input'
import { Select } from '@/components/ui/Select'
import { Spinner } from '@/components/ui/Spinner'
import { Switch } from '@/components/ui/Switch'
import { errorMessage } from '@/features/auth/utils/serverErrors'
import { ApiError } from '@/lib/api/client'
import { diffSettings, type OrganizationSettings, useOrganizationSettings, useUpdateOrganizationSettings } from '../api/settingsApi'

const FALLBACK_TIMEZONES = ['Africa/Cairo', 'Asia/Riyadh', 'Asia/Dubai', 'Asia/Kuwait', 'Asia/Qatar', 'Asia/Amman', 'Europe/London', 'UTC']

const timezones = (() => {
  try {
    return Intl.supportedValuesOf('timeZone')
  } catch {
    return FALLBACK_TIMEZONES
  }
})()

/** "Preferences" screen: organization rules that shape attendance and access. */
export function PreferencesPage() {
  const settings = useOrganizationSettings()

  if (settings.isError) return <Alert>{errorMessage(settings.error, '')}</Alert>
  if (settings.isPending) {
    return (
      <div className="flex justify-center p-10">
        <Spinner className="size-6 text-brand-600" />
      </div>
    )
  }

  return <PreferencesForm saved={settings.data} />
}

/** The editable copy starts from the saved settings; after saving, `saved` updates and the diff is empty again. */
function PreferencesForm({ saved }: { saved: OrganizationSettings }) {
  const { t } = useTranslation('settings')
  const update = useUpdateOrganizationSettings()
  const [draft, setDraft] = useState<OrganizationSettings>(saved)

  const patch = diffSettings(saved, draft)
  const dirty = Object.keys(patch).length > 0
  const fieldError = (field: string) => (update.error instanceof ApiError ? update.error.errors[field]?.[0] : undefined)

  const setAttendance = <K extends keyof OrganizationSettings['attendance']>(key: K, value: OrganizationSettings['attendance'][K]) =>
    setDraft({ ...draft, attendance: { ...draft.attendance, [key]: value } })
  const setPreference = (key: keyof OrganizationSettings['preferences'], value: boolean) =>
    setDraft({ ...draft, preferences: { ...draft.preferences, [key]: value } })
  const numberInput = (key: 'grace_period_minutes' | 'heartbeat_interval_seconds' | 'minimum_attendance_percent', min: number, max: number) => (
    <FormField id={key} label={t(`attendance.${key}`)} error={fieldError(`attendance.${key}`)}>
      <Input
        id={key}
        type="number"
        inputMode="numeric"
        min={min}
        max={max}
        value={draft.attendance[key]}
        invalid={!!fieldError(`attendance.${key}`)}
        onChange={(event) => setAttendance(key, Number(event.target.value))}
      />
    </FormField>
  )

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold">{t('title')}</h1>
          <p className="mt-1 text-sm text-slate-500">{t('subtitle')}</p>
        </div>
        <Button disabled={!dirty} loading={update.isPending} onClick={() => update.mutate(patch)}>
          {t('save')}
        </Button>
      </div>

      {update.isSuccess && !dirty && <Alert tone="success">{update.data.message}</Alert>}
      {update.isError && !(update.error instanceof ApiError && update.error.code === 'validation_error') && <Alert>{errorMessage(update.error, '')}</Alert>}

      <div className="grid gap-6 xl:grid-cols-2">
        <Card title={t('attendance.title')}>
          <FormField id="org-name" label={t('general.name')} error={fieldError('name')}>
            <Input id="org-name" value={draft.name} maxLength={150} invalid={!!fieldError('name')} onChange={(event) => setDraft({ ...draft, name: event.target.value })} />
          </FormField>
          <div className="grid gap-4 sm:grid-cols-2">
            <FormField id="timezone" label={t('general.timezone')} error={fieldError('timezone')}>
              <Select
                id="timezone"
                value={draft.timezone}
                onChange={(event) => setDraft({ ...draft, timezone: event.target.value })}
                options={(timezones.includes(draft.timezone) ? timezones : [draft.timezone, ...timezones]).map((zone) => ({ value: zone, label: zone }))}
              />
            </FormField>
            {numberInput('grace_period_minutes', 0, 120)}
            {numberInput('heartbeat_interval_seconds', 10, 300)}
            {numberInput('minimum_attendance_percent', 0, 100)}
          </div>
          <div className="divide-y divide-slate-100">
            {(['track_idle_time', 'allow_breaks', 'lateness_alerts_for_mentors'] as const).map((key) => (
              <Switch
                key={key}
                label={t(`attendance.${key}`)}
                description={t(`attendance.${key}_hint`)}
                checked={draft.attendance[key]}
                onChange={(checked) => setAttendance(key, checked)}
              />
            ))}
          </div>
        </Card>

        <Card title={t('preferences.title')}>
          <div className="divide-y divide-slate-100">
            <Switch
              label={t('preferences.arabic')}
              description={t('preferences.arabic_hint')}
              checked={draft.locale === 'ar'}
              onChange={(checked) => setDraft({ ...draft, locale: checked ? 'ar' : 'en' })}
            />
            {(['recording_consent_notice', 'daily_email_summary', 'two_factor_required'] as const).map((key) => (
              <Switch
                key={key}
                label={t(`preferences.${key}`)}
                description={t(`preferences.${key}_hint`)}
                checked={draft.preferences[key]}
                onChange={(checked) => setPreference(key, checked)}
              />
            ))}
          </div>
        </Card>
      </div>
    </div>
  )
}

function Card({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="space-y-4 rounded-2xl border border-slate-200 bg-white p-6">
      <h2 className="text-sm font-semibold">{title}</h2>
      {children}
    </section>
  )
}
