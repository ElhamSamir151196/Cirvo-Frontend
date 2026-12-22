import { useTranslation } from 'react-i18next'
import { Link } from 'react-router'
import { Alert } from '@/components/ui/Alert'
import { Spinner } from '@/components/ui/Spinner'
import { errorMessage } from '@/features/auth/utils/serverErrors'
import { StatCard } from '@/features/attendance/components/StatCard'
import { Panel } from '@/features/dashboard/components/Panel'
import { usePlatformAuditLog, usePlatformOrganizations, usePlatformOverview } from '../api/platformApi'
import { PlatformAuditItem } from '../components/PlatformAuditItem'
import { Timeline } from '../components/Timeline'
import { useFormatDate } from '../hooks/useFormatDate'

/** Platform operator's home: numbers, companies waiting for review and the latest platform activity. */
export function PlatformHomePage() {
  const { t } = useTranslation('platform')
  const format = useFormatDate()
  const overview = usePlatformOverview()
  const pending = usePlatformOrganizations({ search: '', status: 'pending', page: 1 }, 5)
  const activity = usePlatformAuditLog('', 5)
  const entries = activity.data?.pages[0]?.items ?? []

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold">{t('home.title')}</h1>
        <p className="mt-1 text-sm text-slate-500">{t('home.subtitle')}</p>
      </div>

      {overview.isPending && <Spinner className="size-6 text-brand-600" />}
      {overview.isError && <Alert>{errorMessage(overview.error, '')}</Alert>}
      {overview.data && (
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          <CardLink to="/platform/organizations?status=pending">
            <StatCard label={t('home.pending')} value={overview.data.organizations.pending} hint={t('home.pendingHint')} dot="bg-amber-500" />
          </CardLink>
          <CardLink to="/platform/organizations?status=active">
            <StatCard
              label={t('home.companies')}
              value={overview.data.organizations.active}
              hint={t('home.companiesHint', { total: overview.data.organizations.total, suspended: overview.data.organizations.suspended })}
              dot="bg-emerald-500"
            />
          </CardLink>
          <CardLink to="/platform/users">
            <StatCard
              label={t('home.users')}
              value={overview.data.users.total}
              hint={t('home.usersHint', { recent: overview.data.users.new_last_7_days, suspended: overview.data.users.suspended })}
              dot="bg-brand-blue"
            />
          </CardLink>
          <CardLink to="/platform/contact-messages?status=new">
            <StatCard label={t('home.contact')} value={overview.data.contact_messages.new} hint={t('home.contactHint')} dot="bg-sky-500" />
          </CardLink>
        </div>
      )}

      <div className="grid items-start gap-6 xl:grid-cols-2">
        <Panel title={t('home.waiting')} action={<MoreLink to="/platform/organizations?status=pending" />}>
          {pending.isPending ? (
            <Spinner className="text-brand-600" />
          ) : pending.isError ? (
            <Alert>{errorMessage(pending.error, '')}</Alert>
          ) : pending.data.items.length === 0 ? (
            <p className="text-sm text-slate-500">{t('home.nothingWaiting')}</p>
          ) : (
            <ul className="divide-y divide-slate-100">
              {pending.data.items.map((organization) => (
                <li key={organization.id} className="flex items-center justify-between gap-3 py-3 first:pt-0 last:pb-0">
                  <div className="min-w-0">
                    <Link to={`/platform/organizations/${organization.slug}`} className="block truncate text-sm font-semibold text-brand-600 hover:underline">
                      {organization.name}
                    </Link>
                    <p className="truncate text-xs text-slate-500">{organization.owner?.name}</p>
                  </div>
                  <span className="shrink-0 text-xs text-slate-500">{format(organization.created_at)}</span>
                </li>
              ))}
            </ul>
          )}
        </Panel>

        <Panel title={t('home.activity')} action={<MoreLink to="/platform/audit-log" />}>
          {activity.isPending ? (
            <Spinner className="text-brand-600" />
          ) : activity.isError ? (
            <Alert>{errorMessage(activity.error, '')}</Alert>
          ) : entries.length === 0 ? (
            <p className="text-sm text-slate-500">{t('audit.empty')}</p>
          ) : (
            <Timeline>
              {entries.map((entry) => (
                <PlatformAuditItem key={entry.id} entry={entry} />
              ))}
            </Timeline>
          )}
        </Panel>
      </div>
    </div>
  )
}

function CardLink({ to, children }: { to: string; children: React.ReactNode }) {
  return (
    <Link to={to} className="rounded-2xl transition hover:shadow-md focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-purple">
      {children}
    </Link>
  )
}

function MoreLink({ to }: { to: string }) {
  const { t } = useTranslation('platform')
  return (
    <Link to={to} className="shrink-0 text-sm text-brand-600 hover:underline">
      {t('home.viewAll')}
    </Link>
  )
}
