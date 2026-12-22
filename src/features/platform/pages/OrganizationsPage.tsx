import { useTranslation } from 'react-i18next'
import { Link } from 'react-router'
import { usePlatformOrganizations } from '../api/platformApi'
import { ListCard, TableHead } from '../components/ListCard'
import { StatusBadge } from '../components/StatusBadge'
import { useFormatDate } from '../hooks/useFormatDate'
import { useListState } from '../hooks/useListState'

/** Platform operator: every company; the review queue is the "pending" filter. */
export function OrganizationsPage() {
  const { t } = useTranslation('platform')
  const format = useFormatDate()
  const { search, deferredSearch, status, page, set } = useListState()
  const organizations = usePlatformOrganizations({ search: deferredSearch, status, page })

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold">{t('organizations.title')}</h1>
        <p className="mt-1 text-sm text-slate-500">{t('organizations.subtitle')}</p>
      </div>

      <ListCard
        label={t('filterByStatus')}
        statuses={['pending', 'active', 'suspended', 'rejected']}
        status={status}
        search={search}
        searchPlaceholder={t('organizations.search')}
        onChange={set}
        query={organizations}
        empty={t('organizations.empty')}
      >
        <table className="w-full min-w-[46rem] text-sm">
          <TableHead columns={(['company', 'owner', 'members', 'status', 'registered'] as const).map((column) => t(`columns.${column}`))} />
          <tbody>
            {organizations.data?.items.map((organization) => (
              <tr key={organization.id} className="border-b border-slate-50 last:border-0" data-testid="organization-row">
                <td className="px-4 py-3">
                  <Link to={`/platform/organizations/${organization.slug}`} className="font-semibold text-brand-600 hover:underline">
                    {organization.name}
                  </Link>
                </td>
                <td className="px-4 py-3">
                  {organization.owner ? (
                    <>
                      <p>{organization.owner.name}</p>
                      <p className="text-xs text-slate-500">
                        <span dir="ltr">{organization.owner.phone}</span>
                      </p>
                    </>
                  ) : (
                    '—'
                  )}
                </td>
                <td className="px-4 py-3 text-slate-600">{organization.members_count ?? '—'}</td>
                <td className="px-4 py-3">
                  <StatusBadge status={organization.status} />
                </td>
                <td className="px-4 py-3 text-slate-500">{format(organization.created_at)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </ListCard>
    </div>
  )
}
