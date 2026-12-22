import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Alert } from '@/components/ui/Alert'
import { Select } from '@/components/ui/Select'
import { Spinner } from '@/components/ui/Spinner'
import { errorMessage } from '@/features/auth/utils/serverErrors'
import { usePlatformAuditLog } from '../api/platformApi'
import { PlatformAuditItem } from '../components/PlatformAuditItem'
import { Timeline } from '../components/Timeline'

/** Action groups for the filter (comma lists are sent as filter[action]). */
const GROUPS: Record<string, string> = {
  organizations: 'organization.approved,organization.rejected,organization.suspended,organization.reactivated',
  users: 'user.suspended,user.reactivated,user.sessions_revoked',
  views: 'organization.history_viewed,user.history_viewed',
}

/** Platform operator: what super admins did, newest first. */
export function PlatformAuditLogPage() {
  const { t } = useTranslation('platform')
  const [group, setGroup] = useState('')
  const log = usePlatformAuditLog(GROUPS[group] ?? '')
  const entries = log.data?.pages.flatMap((page) => page.items) ?? []

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold">{t('audit.title')}</h1>
          <p className="mt-1 text-sm text-slate-500">{t('audit.subtitle')}</p>
        </div>
        <Select
          aria-label={t('audit.filter')}
          className="w-52"
          value={group}
          onChange={(event) => setGroup(event.target.value)}
          placeholder={t('audit.groups.all')}
          options={Object.keys(GROUPS).map((key) => ({ value: key, label: t(`audit.groups.${key}`) }))}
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
          <p className="text-center text-sm text-slate-500">{t('audit.empty')}</p>
        ) : (
          <Timeline more={log.hasNextPage} loadingMore={log.isFetchingNextPage} onMore={() => void log.fetchNextPage()}>
            {entries.map((entry) => (
              <PlatformAuditItem key={entry.id} entry={entry} />
            ))}
          </Timeline>
        )}
      </section>
    </div>
  )
}
