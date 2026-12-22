import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Link, useParams } from 'react-router'
import { Alert } from '@/components/ui/Alert'
import { Badge } from '@/components/ui/Badge'
import { Button } from '@/components/ui/Button'
import { Spinner } from '@/components/ui/Spinner'
import { useAuthStore } from '@/features/auth/store/authStore'
import { errorMessage } from '@/features/auth/utils/serverErrors'
import { Panel } from '@/features/dashboard/components/Panel'
import { type UserAction, usePlatformUser, useUserAction } from '../api/platformApi'
import { ActionDialog } from '../components/ActionDialog'
import { BackToList, Details } from '../components/Details'
import { HistoryPanel } from '../components/HistoryPanel'
import { StatusBadge } from '../components/StatusBadge'
import { useFormatDate } from '../hooks/useFormatDate'

/** Platform operator: one account, its companies and devices, and suspend / reactivate / sign out everywhere. */
export function UserDetailsPage() {
  const { id = '' } = useParams()
  const { t } = useTranslation(['platform', 'common'])
  const format = useFormatDate()
  const ownId = useAuthStore((s) => s.user?.id)
  const query = usePlatformUser(id)
  const change = useUserAction()
  const [action, setAction] = useState<UserAction | null>(null)

  const back = <BackToList to="/platform/users">{t('users.back')}</BackToList>

  if (query.isPending) return <Spinner className="size-6 text-brand-600" />
  if (query.isError)
    return (
      <div className="space-y-4">
        {back}
        <Alert>{errorMessage(query.error, '')}</Alert>
      </div>
    )

  const user = query.data
  const memberships = user.memberships ?? []
  const sessions = user.sessions ?? []
  // Your own account can't be suspended (API rule), and signing yourself out here would end this session.
  const actions: UserAction[] =
    user.id === ownId ? [] : [...(sessions.length > 0 ? (['revoke-sessions'] as const) : []), user.status === 'active' ? 'suspend' : 'reactivate']

  return (
    <div className="space-y-6">
      {back}
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="space-y-2">
          <h1 className="text-2xl font-bold">{user.name}</h1>
          <div className="flex gap-2">
            <StatusBadge status={user.status} />
            {user.is_super_admin && (
              <Badge tone="brand" dot={false}>
                {t('users.superAdmin')}
              </Badge>
            )}
          </div>
        </div>
        <div className="flex flex-wrap gap-2">
          {actions.map((key) => (
            <Button
              key={key}
              variant={key === 'reactivate' ? 'primary' : 'outline'}
              onClick={() => {
                change.reset()
                setAction(key)
              }}
            >
              {t(`users.actions.${key}`)}
            </Button>
          ))}
        </div>
      </div>

      {user.suspension_reason && <Alert tone="warning">{t('reason', { reason: user.suspension_reason })}</Alert>}

      <Panel title={t('users.details')}>
        <Details
          rows={[
            { label: t('columns.phone'), value: <span dir="ltr">{user.phone}</span> },
            { label: t('columns.lastSignIn'), value: user.last_login_at ? format(user.last_login_at, true) : t('users.never') },
            { label: t('columns.registered'), value: format(user.created_at, true) },
          ]}
        />
      </Panel>

      <div className="grid items-start gap-6 xl:grid-cols-2">
        <Panel title={t('users.companies')}>
          {memberships.length === 0 ? (
            <p className="text-sm text-slate-500">{t('users.noCompanies')}</p>
          ) : (
            <ul className="divide-y divide-slate-100">
              {memberships.map((membership) => (
                <li key={membership.id} className="flex items-center justify-between gap-3 py-3 first:pt-0 last:pb-0" data-testid="user-membership">
                  <div className="min-w-0 text-sm">
                    {membership.organization ? (
                      <Link to={`/platform/organizations/${membership.organization.slug}`} className="font-semibold text-brand-600 hover:underline">
                        {membership.organization.name}
                      </Link>
                    ) : (
                      '—'
                    )}
                    <p className="text-xs text-slate-500">
                      {membership.role ? t(`common:home.roles.${membership.role}`) : '—'} · {format(membership.joined_at)}
                    </p>
                  </div>
                  <StatusBadge status={membership.status} />
                </li>
              ))}
            </ul>
          )}
        </Panel>

        <Panel title={t('users.devices')}>
          {sessions.length === 0 ? (
            <p className="text-sm text-slate-500">{t('users.noDevices')}</p>
          ) : (
            <ul className="divide-y divide-slate-100">
              {sessions.map((session) => (
                <li key={session.id} className="py-3 text-sm first:pt-0 last:pb-0" data-testid="user-session">
                  <p className="font-medium">{session.device_name}</p>
                  <p className="text-xs text-slate-500">
                    {session.ip_address && <span dir="ltr">{session.ip_address} · </span>}
                    {t('users.lastUsed', { date: format(session.last_used_at ?? session.created_at, true) })}
                  </p>
                </li>
              ))}
            </ul>
          )}
        </Panel>
      </div>

      <HistoryPanel key={user.id} kind="users" id={user.id} />

      {action && (
        <ActionDialog
          title={t(`users.confirm.${action}Title`, { name: user.name })}
          body={t(`users.confirm.${action}Body`)}
          confirmLabel={t(`users.actions.${action}`)}
          danger={action === 'suspend'}
          withReason={action === 'suspend'}
          pending={change.isPending}
          error={change.isError ? errorMessage(change.error, '') : null}
          onConfirm={(reason) => change.mutate({ id: user.id, action, reason }, { onSuccess: () => setAction(null) })}
          onClose={() => setAction(null)}
        />
      )}
    </div>
  )
}
