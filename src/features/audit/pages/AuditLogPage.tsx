import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Alert } from '@/components/ui/Alert'
import { Button } from '@/components/ui/Button'
import { Select } from '@/components/ui/Select'
import { Spinner } from '@/components/ui/Spinner'
import { errorMessage } from '@/features/auth/utils/serverErrors'
import { useAuditLog, type AuditEntry } from '../api/auditApi'

/** Action groups for the filter (comma lists are sent as filter[action]). */
const GROUPS: Record<string, string> = {
  members: 'member.role_changed,member.team_changed,member.suspended,member.reactivated,member.removed,member.sessions_revoked',
  invitations: 'member.invited,invitation.resent,invitation.revoked,invitation.accepted',
  teams: 'team.created,team.renamed,team.deleted',
  settings: 'settings.updated',
}

/** "Audit log" screen: append-only timeline of who changed what, when and why. */
export function AuditLogPage() {
  const { t } = useTranslation('audit')
  const [group, setGroup] = useState('')
  const log = useAuditLog(GROUPS[group] ?? '')
  const entries = log.data?.pages.flatMap((page) => page.data) ?? []

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold">{t('title')}</h1>
          <p className="mt-1 text-sm text-slate-500">{t('subtitle')}</p>
        </div>
        <Select
          aria-label={t('filter')}
          className="w-52"
          value={group}
          onChange={(event) => setGroup(event.target.value)}
          placeholder={t('groups.all')}
          options={Object.keys(GROUPS).map((key) => ({ value: key, label: t(`groups.${key}`) }))}
        />
      </div>

      <section className="rounded-2xl border border-slate-200 bg-white p-6">
        {log.isPending ? (
          <div className="flex justify-center p-6">
            <Spinner className="size-6 text-brand-600" />
          </div>
        ) : log.isError ? (
          <Alert>{errorMessage(log.error, '')}</Alert>
        ) : entries.length === 0 ? (
          <p className="text-center text-sm text-slate-500">{t('empty')}</p>
        ) : (
          <ol className="relative space-y-6 border-s border-slate-200 ps-6">
            {entries.map((entry) => (
              <AuditItem key={entry.id} entry={entry} />
            ))}
          </ol>
        )}

        {log.hasNextPage && (
          <div className="mt-6 flex justify-center">
            <Button variant="outline" loading={log.isFetchingNextPage} onClick={() => void log.fetchNextPage()}>
              {t('loadMore')}
            </Button>
          </div>
        )}
      </section>
    </div>
  )
}

function AuditItem({ entry }: { entry: AuditEntry }) {
  const { t, i18n } = useTranslation('audit')
  const params = { actor: entry.actor?.name ?? t('someone'), subject: entry.subject?.label ?? '' }
  const sentence = i18n.exists(`audit:actions.${entry.action}`) ? t(`actions.${entry.action}`, params) : entry.action
  const changes = Object.keys({ ...entry.before, ...entry.after })

  return (
    <li className="relative" data-testid="audit-entry">
      <span className="absolute -start-[1.95rem] top-1.5 size-2.5 rounded-full border-2 border-white bg-brand-blue ring-2 ring-brand-blue/20" aria-hidden="true" />
      <p className="text-sm font-medium text-slate-900">{sentence}</p>
      <p className="mt-0.5 text-xs text-slate-500">
        <time dateTime={entry.created_at}>{formatWhen(entry.created_at, i18n.resolvedLanguage ?? 'en')}</time>
      </p>
      {entry.reason && <p className="mt-1 text-xs text-slate-500">{t('reason', { reason: entry.reason })}</p>}
      {changes.length > 0 && (
        <ul className="mt-2 flex flex-wrap gap-2">
          {changes.map((key) => (
            <li key={key} className="flex items-center gap-1 text-xs">
              <span className="text-slate-500">{label(t, key)}:</span>
              {entry.before && key in entry.before && (
                <span className="rounded bg-red-50 px-1.5 py-0.5 text-red-700 line-through">{value(t, key, entry.before[key])}</span>
              )}
              {entry.after && key in entry.after && <span className="rounded bg-emerald-50 px-1.5 py-0.5 text-emerald-700">{value(t, key, entry.after[key])}</span>}
            </li>
          ))}
        </ul>
      )}
    </li>
  )
}

type Translate = ReturnType<typeof useTranslation<'audit'>>['t']

const label = (t: Translate, key: string) => t(`fields.${key}`, { defaultValue: key })

/** Shows stored values in the reader's language (roles, statuses, on/off). */
function value(t: Translate, key: string, raw: unknown): string {
  if (raw === null || raw === undefined || raw === '') return '—'
  if (typeof raw === 'boolean') return raw ? t('on') : t('off')
  if (key === 'role' || key === 'status') return t(`values.${String(raw)}`, { defaultValue: String(raw) })
  return String(raw)
}

/** "9:42 PM" today, "Yesterday", otherwise a short date. */
function formatWhen(iso: string, language: string): string {
  const date = new Date(iso)
  const days = Math.round((new Date().setHours(0, 0, 0, 0) - new Date(iso).setHours(0, 0, 0, 0)) / 86_400_000)
  const time = new Intl.DateTimeFormat(language, { timeStyle: 'short' }).format(date)
  if (days === 0) return time
  if (days === 1) return `${new Intl.RelativeTimeFormat(language, { numeric: 'auto' }).format(-1, 'day')} · ${time}`
  return new Intl.DateTimeFormat(language, { dateStyle: 'medium', timeStyle: 'short' }).format(date)
}
