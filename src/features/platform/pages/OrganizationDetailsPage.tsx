import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Link, useParams } from 'react-router'
import { Alert } from '@/components/ui/Alert'
import { Button } from '@/components/ui/Button'
import { Spinner } from '@/components/ui/Spinner'
import { errorMessage } from '@/features/auth/utils/serverErrors'
import { StatCard } from '@/features/attendance/components/StatCard'
import type { OrganizationStatus } from '@/features/auth/types'
import { Panel } from '@/features/dashboard/components/Panel'
import { type OrganizationAction, useOrganizationAction, usePlatformOrganization } from '../api/platformApi'
import { ActionDialog } from '../components/ActionDialog'
import { BackToList, Details } from '../components/Details'
import { HistoryPanel } from '../components/HistoryPanel'
import { StatusBadge } from '../components/StatusBadge'
import { useFormatDate } from '../hooks/useFormatDate'

/** What the API allows in each status. */
const ACTIONS: Record<OrganizationStatus, OrganizationAction[]> = {
  pending: ['approve', 'reject'],
  active: ['suspend'],
  suspended: ['reactivate'],
  rejected: [],
}
const DANGER: OrganizationAction[] = ['reject', 'suspend']

/** Platform operator: one company, its counters, its activity, and approve / reject / suspend / reactivate. */
export function OrganizationDetailsPage() {
  const { slug = '' } = useParams()
  const { t } = useTranslation('platform')
  const format = useFormatDate()
  const query = usePlatformOrganization(slug)
  const change = useOrganizationAction()
  const [action, setAction] = useState<OrganizationAction | null>(null)

  const back = <BackToList to="/platform/organizations">{t('organizations.back')}</BackToList>

  if (query.isPending) return <Spinner className="size-6 text-brand-600" />
  if (query.isError)
    return (
      <div className="space-y-4">
        {back}
        <Alert>{errorMessage(query.error, '')}</Alert>
      </div>
    )

  const organization = query.data
  const stats = organization.stats
  const reason = organization.suspension_reason ?? organization.rejection_reason

  return (
    <div className="space-y-6">
      {back}
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="space-y-2">
          <h1 className="text-2xl font-bold">{organization.name}</h1>
          <StatusBadge status={organization.status} />
        </div>
        <div className="flex gap-2">
          {ACTIONS[organization.status].map((key) => (
            <Button
              key={key}
              variant={DANGER.includes(key) ? 'outline' : 'primary'}
              onClick={() => {
                change.reset()
                setAction(key)
              }}
            >
              {t(`organizations.actions.${key}`)}
            </Button>
          ))}
        </div>
      </div>

      {reason && <Alert tone="warning">{t('reason', { reason })}</Alert>}

      {stats && (
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          <StatCard label={t('organizations.stats.members')} value={stats.members.total} hint={t('organizations.stats.membersHint', { active: stats.members.active ?? 0 })} />
          <StatCard label={t('organizations.stats.workspaces')} value={stats.workspaces} />
          <StatCard label={t('organizations.stats.rooms')} value={stats.rooms} />
          <StatCard label={t('organizations.stats.lastActivity')} value={<span className="text-base">{format(stats.last_activity_at, true)}</span>} />
        </div>
      )}

      <Panel
        title={t('organizations.details')}
        action={
          <Link to={`/platform/users?organization=${organization.slug}`} className="shrink-0 text-sm text-brand-600 hover:underline">
            {t('organizations.viewAccounts')}
          </Link>
        }
      >
        <Details
          rows={[
            {
              label: t('columns.owner'),
              value: organization.owner && (
                <Link to={`/platform/users/${organization.owner.id}`} className="text-brand-600 hover:underline">
                  {organization.owner.name}
                </Link>
              ),
            },
            { label: t('columns.phone'), value: organization.owner && <span dir="ltr">{organization.owner.phone}</span> },
            { label: t('organizations.expectedStudents'), value: organization.expected_students && <span dir="ltr">{organization.expected_students}</span> },
            { label: t('organizations.timezone'), value: organization.timezone },
            { label: t('columns.registered'), value: format(organization.created_at, true) },
            { label: t('organizations.approvedAt'), value: format(organization.approved_at, true) },
          ]}
        />
      </Panel>

      <HistoryPanel key={organization.slug} kind="organizations" id={organization.slug} />

      {action && (
        <ActionDialog
          title={t(`organizations.confirm.${action}Title`, { name: organization.name })}
          body={t(`organizations.confirm.${action}Body`)}
          confirmLabel={t(`organizations.actions.${action}`)}
          danger={DANGER.includes(action)}
          withReason={DANGER.includes(action)}
          pending={change.isPending}
          error={change.isError ? errorMessage(change.error, '') : null}
          onConfirm={(text) => change.mutate({ slug: organization.slug, action, reason: text }, { onSuccess: () => setAction(null) })}
          onClose={() => setAction(null)}
        />
      )}
    </div>
  )
}
