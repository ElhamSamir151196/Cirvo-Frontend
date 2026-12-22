import { useTranslation } from 'react-i18next'
import { Link } from 'react-router'
import { Badge } from '@/components/ui/Badge'
import { Button } from '@/components/ui/Button'
import { usePlatformUsers } from '../api/platformApi'
import { ListCard, TableHead } from '../components/ListCard'
import { StatusBadge } from '../components/StatusBadge'
import { useFormatDate } from '../hooks/useFormatDate'
import { useListState } from '../hooks/useListState'

/** Platform operator: every account, across companies. `?organization=slug` narrows it to one company. */
export function UsersPage() {
  const { t } = useTranslation('platform')
  const format = useFormatDate()
  const { search, deferredSearch, status, organization, page, set } = useListState()
  const users = usePlatformUsers({ search: deferredSearch, status, organization, page })

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold">{t('users.title')}</h1>
        <p className="mt-1 text-sm text-slate-500">{t('users.subtitle')}</p>
      </div>

      {organization && (
        <div className="flex flex-wrap items-center gap-3 text-sm">
          <span>{t('users.inCompany', { company: organization })}</span>
          <Button variant="outline" className="h-8 px-3 text-xs" onClick={() => set('organization', '')}>
            {t('users.allCompanies')}
          </Button>
        </div>
      )}

      <ListCard
        label={t('filterByStatus')}
        statuses={['active', 'suspended']}
        status={status}
        search={search}
        searchPlaceholder={t('users.search')}
        onChange={set}
        query={users}
        empty={t('users.empty')}
      >
        <table className="w-full min-w-[46rem] text-sm">
          <TableHead columns={(['account', 'phone', 'companies', 'status', 'lastSignIn'] as const).map((column) => t(`columns.${column}`))} />
          <tbody>
            {users.data?.items.map((user) => (
              <tr key={user.id} className="border-b border-slate-50 last:border-0" data-testid="user-row">
                <td className="px-4 py-3">
                  <Link to={`/platform/users/${user.id}`} className="me-2 font-semibold text-brand-600 hover:underline">
                    {user.name}
                  </Link>
                  {user.is_super_admin && (
                    <Badge tone="brand" dot={false}>
                      {t('users.superAdmin')}
                    </Badge>
                  )}
                </td>
                <td className="px-4 py-3 text-slate-600">
                  <span dir="ltr">{user.phone}</span>
                </td>
                <td className="px-4 py-3 text-slate-600">{user.organizations_count ?? '—'}</td>
                <td className="px-4 py-3">
                  <StatusBadge status={user.status} />
                </td>
                <td className="px-4 py-3 text-slate-500">{user.last_login_at ? format(user.last_login_at, true) : t('users.never')}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </ListCard>
    </div>
  )
}
