import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Alert } from '@/components/ui/Alert'
import { Button } from '@/components/ui/Button'
import { Icon } from '@/components/ui/Icon'
import { Spinner } from '@/components/ui/Spinner'
import { errorMessage } from '@/features/auth/utils/serverErrors'
import { useOrganizationSettings } from '@/features/settings/api/settingsApi'
import { cn } from '@/lib/utils/cn'
import { useCalendar, useSchedule } from '../api/schedulesApi'
import { ExceptionsModal } from '../components/ExceptionsModal'
import { ScheduleModal } from '../components/ScheduleModal'
import { SessionModal } from '../components/SessionModal'
import { WeekCalendar } from '../components/WeekCalendar'
import { SCHEDULE_COLORS } from '../components/sessionColors'
import { useOrganizationToday, useWeek } from '../hooks'
import type { Audience, ScheduledSession } from '../types'
import { formatDay } from '../utils/dates'

const AUDIENCES: Audience[] = ['everyone', 'mentors', 'students']

/** Schedules screen (admin): the week's sessions of everyone, "New schedule", holidays and absences. */
export function SchedulesPage() {
  const { t, i18n } = useTranslation('schedules')
  const language = i18n.resolvedLanguage ?? 'en'
  const { timezone, today } = useOrganizationToday()
  const week = useWeek(today)
  const [audience, setAudience] = useState<Audience>('everyone')
  const calendar = useCalendar(week.start, week.end, audience)
  const settings = useOrganizationSettings()

  const [creating, setCreating] = useState(false)
  const [exceptionsOpen, setExceptionsOpen] = useState(false)
  const [selected, setSelected] = useState<ScheduledSession | null>(null)
  const [editingId, setEditingId] = useState<string | null>(null)
  const editing = useSchedule(editingId)

  const defaults = {
    timezone,
    today,
    grace_minutes: settings.data?.attendance.grace_period_minutes ?? 10,
    minimum_attendance_percent: settings.data?.attendance.minimum_attendance_percent ?? 80,
    color: SCHEDULE_COLORS[new Set(calendar.data?.sessions.map((session) => session.schedule_id)).size % SCHEDULE_COLORS.length],
  }

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-2xl font-bold">{t('title')}</h1>
        <p className="mt-1 text-sm text-slate-500">{t('subtitle', { timezone })}</p>
      </div>

      <div className="flex flex-wrap items-center gap-3">
        <div role="tablist" aria-label={t('audience.label')} className="flex rounded-lg border border-slate-200 bg-white p-1">
          {AUDIENCES.map((key) => (
            <button
              key={key}
              role="tab"
              type="button"
              aria-selected={audience === key}
              onClick={() => setAudience(key)}
              className={cn('rounded-md px-4 py-1.5 text-sm transition', audience === key ? 'bg-brand-50 font-semibold text-brand-600' : 'text-slate-500 hover:text-slate-800')}
            >
              {t(`audience.${key}`)}
            </button>
          ))}
        </div>
        <Button onClick={() => setCreating(true)}>
          <Icon name="plus" />
          {t('newSchedule')}
        </Button>
        <Button variant="outline" onClick={() => setExceptionsOpen(true)}>
          <Icon name="calendar" />
          {t('exceptions.open')}
        </Button>

        <div className="ms-auto flex items-center gap-1">
          <Button variant="ghost" className="h-8 px-2" aria-label={t('week.previous')} onClick={() => week.setOffset(week.offset - 1)}>
            <Icon name="chevron" className="size-4 rotate-90 rtl:-rotate-90" />
          </Button>
          <span className="min-w-36 text-center text-sm font-medium">
            {formatDay(week.start, language, { day: 'numeric', month: 'short' })} – {formatDay(week.end, language, { day: 'numeric', month: 'short' })}
          </span>
          <Button variant="ghost" className="h-8 px-2" aria-label={t('week.next')} onClick={() => week.setOffset(week.offset + 1)}>
            <Icon name="chevron" className="size-4 -rotate-90 rtl:rotate-90" />
          </Button>
          {week.offset !== 0 && (
            <Button variant="outline" className="h-8 px-3 text-xs" onClick={() => week.setOffset(0)}>
              {t('week.thisWeek')}
            </Button>
          )}
        </div>
      </div>

      {calendar.error && <Alert>{errorMessage(calendar.error, '')}</Alert>}
      {calendar.isPending ? (
        <div className="flex justify-center py-16">
          <Spinner className="size-6 text-brand-600" />
        </div>
      ) : (
        calendar.data && (
          <>
            <WeekCalendar days={week.days} today={today} sessions={calendar.data.sessions} holidays={calendar.data.holidays} onSelect={setSelected} />
            {calendar.data.sessions.length === 0 && <p className="text-center text-sm text-slate-500">{t('empty')}</p>}
          </>
        )
      )}

      {creating && <ScheduleModal open onClose={() => setCreating(false)} defaults={defaults} />}
      {editingId && editing.data && <ScheduleModal key={editing.data.id} open schedule={editing.data} onClose={() => setEditingId(null)} defaults={defaults} />}
      {selected && (
        <SessionModal
          session={selected}
          today={today}
          onClose={() => setSelected(null)}
          onEdit={(id) => {
            setSelected(null)
            setEditingId(id)
          }}
        />
      )}
      <ExceptionsModal open={exceptionsOpen} onClose={() => setExceptionsOpen(false)} today={today} />
    </div>
  )
}
