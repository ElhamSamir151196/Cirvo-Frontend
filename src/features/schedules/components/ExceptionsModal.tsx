import { useDeferredValue, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Alert } from '@/components/ui/Alert'
import { Button } from '@/components/ui/Button'
import { FormField } from '@/components/ui/FormField'
import { Icon } from '@/components/ui/Icon'
import { Input } from '@/components/ui/Input'
import { Modal } from '@/components/ui/Modal'
import { Select } from '@/components/ui/Select'
import { errorMessage, validationMessage } from '@/features/auth/utils/serverErrors'
import { useMembers } from '@/features/members/api/membersApi'
import { cn } from '@/lib/utils/cn'
import { useAbsences, useAddAbsence, useAddHoliday, useHolidays, useRemoveAbsence, useRemoveHoliday } from '../api/schedulesApi'
import type { AbsenceType } from '../types'
import { formatDay } from '../utils/dates'

type Tab = 'holidays' | 'absences'

const ABSENCE_TYPES: AbsenceType[] = ['leave', 'sick', 'absence']

/** Schedule exceptions: public holidays (no sessions) and approved absences / leave (excused). */
export function ExceptionsModal({ open, onClose, today }: { open: boolean; onClose: () => void; today: string }) {
  const { t } = useTranslation('schedules')
  const [tab, setTab] = useState<Tab>('holidays')

  return (
    <Modal open={open} onClose={onClose} title={t('exceptions.title')} description={t('exceptions.description')} className="max-w-xl">
      <div role="tablist" aria-label={t('exceptions.title')} className="flex rounded-lg border border-slate-200 p-1">
        {(['holidays', 'absences'] as const).map((key) => (
          <button
            key={key}
            role="tab"
            type="button"
            aria-selected={tab === key}
            onClick={() => setTab(key)}
            className={cn('flex-1 rounded-md px-3 py-1.5 text-sm transition', tab === key ? 'bg-slate-100 font-semibold' : 'text-slate-500 hover:text-slate-800')}
          >
            {t(`exceptions.${key}`)}
          </button>
        ))}
      </div>
      {open && (tab === 'holidays' ? <Holidays today={today} /> : <Absences today={today} />)}
    </Modal>
  )
}

function Holidays({ today }: { today: string }) {
  const { t, i18n } = useTranslation('schedules')
  const holidays = useHolidays()
  const add = useAddHoliday()
  const remove = useRemoveHoliday()
  const [date, setDate] = useState('')
  const [name, setName] = useState('')

  return (
    <div className="space-y-4">
      <form
        className="grid grid-cols-[1fr_1.4fr_auto] items-end gap-2"
        onSubmit={(event) => {
          event.preventDefault()
          add.mutate(
            { date, name: name.trim() },
            {
              onSuccess: () => {
                setDate('')
                setName('')
              },
            },
          )
        }}
      >
        <FormField id="holiday-date" label={t('exceptions.date')} error={validationMessage(add.error, 'date')}>
          <Input id="holiday-date" type="date" min={today} value={date} onChange={(event) => setDate(event.target.value)} required />
        </FormField>
        <FormField id="holiday-name" label={t('exceptions.name')} error={validationMessage(add.error, 'name')}>
          <Input id="holiday-name" value={name} maxLength={120} placeholder={t('exceptions.namePlaceholder')} onChange={(event) => setName(event.target.value)} required />
        </FormField>
        <Button type="submit" loading={add.isPending} disabled={!date || name.trim().length < 2}>
          {t('exceptions.add')}
        </Button>
      </form>

      <ul className="divide-y divide-slate-100 rounded-lg border border-slate-200">
        {holidays.data?.length === 0 && <li className="p-3 text-sm text-slate-500">{t('exceptions.noHolidays')}</li>}
        {holidays.data?.map((holiday) => (
          <li key={holiday.id} className="flex items-center gap-3 px-3 py-2 text-sm">
            <span className="w-32 text-slate-500">{formatDay(holiday.date, i18n.resolvedLanguage ?? 'en', { day: 'numeric', month: 'short', year: 'numeric' })}</span>
            <span className="font-medium">{holiday.name}</span>
            <button type="button" className="ms-auto text-slate-400 hover:text-red-600" aria-label={t('exceptions.removeHoliday', { name: holiday.name })} onClick={() => remove.mutate(holiday.id)}>
              <Icon name="close" className="size-4" />
            </button>
          </li>
        ))}
      </ul>
      {remove.error && <Alert>{errorMessage(remove.error, '')}</Alert>}
    </div>
  )
}

function Absences({ today }: { today: string }) {
  const { t, i18n } = useTranslation('schedules')
  const language = i18n.resolvedLanguage ?? 'en'
  const absences = useAbsences()
  const add = useAddAbsence()
  const remove = useRemoveAbsence()
  const [search, setSearch] = useState('')
  const members = useMembers({ status: 'active', search: useDeferredValue(search.trim()), page: 1 })
  const [form, setForm] = useState({ user_id: '', type: 'leave' as AbsenceType, starts_on: today, ends_on: today, reason: '' })

  const field = (key: string) => validationMessage(add.error, key)

  return (
    <div className="space-y-4">
      <form
        className="space-y-3 rounded-lg border border-slate-200 p-3"
        onSubmit={(event) => {
          event.preventDefault()
          add.mutate({ ...form, reason: form.reason.trim() || undefined }, { onSuccess: () => setForm({ ...form, user_id: '', reason: '' }) })
        }}
      >
        <div className="grid grid-cols-2 gap-2">
          <Input type="search" aria-label={t('exceptions.searchMember')} placeholder={t('exceptions.searchMember')} value={search} onChange={(event) => setSearch(event.target.value)} />
          <Select
            aria-label={t('exceptions.member')}
            value={form.user_id}
            placeholder={t('exceptions.member')}
            invalid={!!field('user_id')}
            onChange={(event) => setForm({ ...form, user_id: event.target.value })}
            options={(members.data?.members ?? []).map((member) => ({ value: member.user.id, label: member.user.name }))}
          />
        </div>
        <div className="grid grid-cols-3 gap-2">
          <FormField id="absence-type" label={t('exceptions.type')}>
            <Select id="absence-type" value={form.type} onChange={(event) => setForm({ ...form, type: event.target.value as AbsenceType })} options={ABSENCE_TYPES.map((value) => ({ value, label: t(`absenceTypes.${value}`) }))} />
          </FormField>
          <FormField id="absence-from" label={t('exceptions.from')} error={field('starts_on')}>
            <Input id="absence-from" type="date" value={form.starts_on} onChange={(event) => setForm({ ...form, starts_on: event.target.value })} required />
          </FormField>
          <FormField id="absence-to" label={t('exceptions.to')} error={field('ends_on')}>
            <Input id="absence-to" type="date" min={form.starts_on} value={form.ends_on} onChange={(event) => setForm({ ...form, ends_on: event.target.value })} required />
          </FormField>
        </div>
        <div className="flex items-end gap-2">
          <div className="flex-1">
            <FormField id="absence-reason" label={t('exceptions.reason')}>
              <Input id="absence-reason" value={form.reason} maxLength={500} onChange={(event) => setForm({ ...form, reason: event.target.value })} />
            </FormField>
          </div>
          <Button type="submit" loading={add.isPending} disabled={!form.user_id}>
            {t('exceptions.record')}
          </Button>
        </div>
      </form>

      <ul className="max-h-60 divide-y divide-slate-100 overflow-y-auto rounded-lg border border-slate-200">
        {absences.data?.length === 0 && <li className="p-3 text-sm text-slate-500">{t('exceptions.noAbsences')}</li>}
        {absences.data?.map((absence) => (
          <li key={absence.id} className="flex items-center gap-3 px-3 py-2 text-sm">
            <div className="min-w-0">
              <p className="font-medium">{absence.user.name}</p>
              <p className="text-xs text-slate-500">
                {t(`absenceTypes.${absence.type}`)} · {formatDay(absence.starts_on, language, { day: 'numeric', month: 'short' })} – {formatDay(absence.ends_on, language, { day: 'numeric', month: 'short' })}
                {absence.reason && ` · ${absence.reason}`}
              </p>
            </div>
            <button type="button" className="ms-auto text-slate-400 hover:text-red-600" aria-label={t('exceptions.removeAbsence', { name: absence.user.name })} onClick={() => remove.mutate(absence.id)}>
              <Icon name="close" className="size-4" />
            </button>
          </li>
        ))}
      </ul>
      {add.error && !field('user_id') && !field('starts_on') && !field('ends_on') && <Alert>{errorMessage(add.error, '')}</Alert>}
    </div>
  )
}
