import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Alert } from '@/components/ui/Alert'
import { Button } from '@/components/ui/Button'
import { FormField } from '@/components/ui/FormField'
import { Input } from '@/components/ui/Input'
import { Modal } from '@/components/ui/Modal'
import { Select } from '@/components/ui/Select'
import { Switch } from '@/components/ui/Switch'
import { errorMessage, validationMessage } from '@/features/auth/utils/serverErrors'
import { cn } from '@/lib/utils/cn'
import { useSaveSchedule } from '../api/schedulesApi'
import type { Schedule, ScheduleColor, ScheduleForm } from '../types'
import { WEEKDAYS, formatWeekday, timezoneOptions } from '../utils/dates'
import { ParticipantPicker, type Picked } from './ParticipantPicker'
import { SCHEDULE_COLORS, sessionColors } from './sessionColors'

interface ScheduleModalProps {
  open: boolean
  onClose: () => void
  /** Edit this schedule; create a new one when absent. */
  schedule?: Schedule
  defaults: { timezone: string; grace_minutes: number; minimum_attendance_percent: number; today: string; color: ScheduleColor }
}

const initialForm = (schedule: Schedule | undefined, defaults: ScheduleModalProps['defaults']): ScheduleForm => ({
  title: schedule?.title ?? '',
  color: schedule?.color ?? defaults.color,
  kind: schedule?.kind ?? 'recurring',
  timezone: schedule?.timezone ?? defaults.timezone,
  days: schedule?.days ?? [6, 0, 1, 2, 3],
  start_time: schedule?.start_time ?? '09:00',
  end_time: schedule?.end_time ?? '13:00',
  starts_on: schedule?.kind === 'one_off' ? schedule.starts_on : defaults.today,
  grace_minutes: schedule?.grace_minutes ?? defaults.grace_minutes,
  minimum_attendance_percent: schedule?.minimum_attendance_percent ?? defaults.minimum_attendance_percent,
  break_minutes: schedule?.break_minutes ?? 0,
  user_ids: [],
  team_ids: [],
})

/**
 * "New schedule" modal of the design (also used to edit): members or team, start, end, grace period,
 * timezone and weekdays. Changes apply to upcoming sessions only.
 */
export function ScheduleModal({ open, onClose, schedule, defaults }: ScheduleModalProps) {
  const { t, i18n } = useTranslation('schedules')
  const save = useSaveSchedule()
  const [form, setForm] = useState(() => initialForm(schedule, defaults))
  const [users, setUsers] = useState<Picked>(() => new Map((schedule?.participants.users ?? []).map((user) => [user.id, user.name])))
  const [teams, setTeams] = useState<Picked>(() => new Map((schedule?.participants.teams ?? []).map((team) => [team.id, team.name])))
  const [timezones] = useState(() => timezoneOptions(defaults.timezone))

  const set = <K extends keyof ScheduleForm>(key: K, value: ScheduleForm[K]) => setForm((current) => ({ ...current, [key]: value }))
  const recurring = form.kind === 'recurring'

  const close = () => {
    save.reset()
    onClose()
  }

  const submit = () =>
    save.mutate(
      {
        id: schedule?.id,
        form: {
          ...form,
          title: form.title.trim(),
          days: recurring ? form.days : undefined,
          starts_on: recurring ? (schedule?.starts_on ?? defaults.today) : form.starts_on,
          user_ids: [...users.keys()],
          team_ids: [...teams.keys()],
        },
      },
      { onSuccess: close },
    )

  const error = (field: string) => validationMessage(save.error, field)
  const fieldErrors = ['title', 'user_ids', 'days', 'start_time', 'end_time', 'starts_on', 'timezone', 'grace_minutes', 'minimum_attendance_percent', 'break_minutes']
  const otherError = save.error && !fieldErrors.some((field) => error(field)) ? errorMessage(save.error, '') : null

  return (
    <Modal
      open={open}
      onClose={close}
      title={schedule ? t('form.editTitle') : t('form.title')}
      description={recurring ? t('form.description') : t('form.oneOffDescription')}
      className="max-w-xl"
      footer={
        <>
          <Button variant="outline" onClick={close}>
            {t('cancel')}
          </Button>
          <Button type="submit" form="schedule-form" loading={save.isPending} disabled={form.title.trim().length < 2}>
            {schedule ? t('form.save') : t('form.create')}
          </Button>
        </>
      }
    >
      <form
        id="schedule-form"
        className="space-y-4"
        onSubmit={(event) => {
          event.preventDefault()
          if (form.title.trim().length >= 2) submit()
        }}
      >
        <FormField id="schedule-title" label={t('form.name')} error={error('title')}>
          <Input id="schedule-title" value={form.title} maxLength={120} placeholder={t('form.namePlaceholder')} onChange={(event) => set('title', event.target.value)} invalid={!!error('title')} autoFocus />
        </FormField>

        <FormField id="schedule-participants" label={t('form.participants')} error={error('user_ids')}>
          <ParticipantPicker
            users={users}
            teams={teams}
            invalid={!!error('user_ids')}
            onChange={(nextUsers, nextTeams) => {
              setUsers(nextUsers)
              setTeams(nextTeams)
            }}
          />
        </FormField>

        <div className="grid grid-cols-2 gap-3">
          <FormField id="schedule-start" label={t('form.start')} error={error('start_time')}>
            <Input id="schedule-start" type="time" value={form.start_time} onChange={(event) => set('start_time', event.target.value)} invalid={!!error('start_time')} required />
          </FormField>
          <FormField id="schedule-end" label={t('form.end')} error={error('end_time')}>
            <Input id="schedule-end" type="time" value={form.end_time} onChange={(event) => set('end_time', event.target.value)} invalid={!!error('end_time')} required />
          </FormField>
        </div>

        <div className="grid grid-cols-2 gap-3">
          <FormField id="schedule-grace" label={t('form.grace')} error={error('grace_minutes')}>
            <div className="flex h-10 items-center rounded-md border border-field-border">
              <button type="button" className="h-full px-3 text-slate-500 hover:text-slate-900" aria-label={t('form.less')} onClick={() => set('grace_minutes', Math.max(0, form.grace_minutes - 5))}>
                −
              </button>
              <input
                id="schedule-grace"
                type="number"
                min={0}
                max={120}
                value={form.grace_minutes}
                onChange={(event) => set('grace_minutes', Number(event.target.value))}
                className="w-full min-w-0 bg-transparent text-center text-sm focus:outline-none"
              />
              <button type="button" className="h-full px-3 text-slate-500 hover:text-slate-900" aria-label={t('form.more')} onClick={() => set('grace_minutes', Math.min(120, form.grace_minutes + 5))}>
                +
              </button>
            </div>
          </FormField>
          <FormField id="schedule-timezone" label={t('form.timezone')} error={error('timezone')}>
            <Select id="schedule-timezone" value={form.timezone} onChange={(event) => set('timezone', event.target.value)} options={timezones.map((zone) => ({ value: zone, label: zone }))} />
          </FormField>
        </div>

        <Switch label={t('form.repeat')} description={t('form.repeatHint')} checked={recurring} onChange={(value) => set('kind', value ? 'recurring' : 'one_off')} />

        {recurring ? (
          <fieldset>
            <legend className="sr-only">{t('form.days')}</legend>
            <div className="flex flex-wrap gap-x-4 gap-y-2">
              {WEEKDAYS.map((day) => (
                <label key={day} className="flex items-center gap-1.5 text-sm">
                  <input
                    type="checkbox"
                    className="size-4 accent-brand-600"
                    checked={form.days?.includes(day) ?? false}
                    onChange={() => set('days', form.days?.includes(day) ? form.days.filter((value) => value !== day) : [...(form.days ?? []), day])}
                  />
                  {formatWeekday(day, i18n.resolvedLanguage ?? 'en')}
                </label>
              ))}
            </div>
            {error('days') && <p className="mt-1 text-xs text-red-600">{error('days')}</p>}
          </fieldset>
        ) : (
          <FormField id="schedule-date" label={t('form.date')} error={error('starts_on')}>
            <Input id="schedule-date" type="date" min={defaults.today} value={form.starts_on ?? ''} onChange={(event) => set('starts_on', event.target.value)} required />
          </FormField>
        )}

        <details className="rounded-lg border border-slate-200 p-3">
          <summary className="cursor-pointer text-sm font-medium">{t('form.policy')}</summary>
          <div className="mt-3 grid grid-cols-2 gap-3">
            <FormField id="schedule-minimum" label={t('form.minimum')} error={error('minimum_attendance_percent')}>
              <Input id="schedule-minimum" type="number" min={0} max={100} value={form.minimum_attendance_percent} onChange={(event) => set('minimum_attendance_percent', Number(event.target.value))} />
            </FormField>
            <FormField id="schedule-breaks" label={t('form.breaks')} error={error('break_minutes')}>
              <Input id="schedule-breaks" type="number" min={0} max={240} value={form.break_minutes} onChange={(event) => set('break_minutes', Number(event.target.value))} />
            </FormField>
          </div>
          <div className="mt-3">
            <p className="mb-1.5 text-sm font-medium text-slate-700">{t('form.color')}</p>
            <div className="flex gap-2">
              {SCHEDULE_COLORS.map((color) => (
                <button
                  key={color}
                  type="button"
                  aria-label={t(`colors.${color}`)}
                  aria-pressed={form.color === color}
                  onClick={() => set('color', color)}
                  className={cn('size-6 rounded-full ring-offset-2', sessionColors[color].swatch, form.color === color && 'ring-2 ring-slate-900')}
                />
              ))}
            </div>
          </div>
        </details>

        {otherError && <Alert>{otherError}</Alert>}
      </form>
    </Modal>
  )
}
