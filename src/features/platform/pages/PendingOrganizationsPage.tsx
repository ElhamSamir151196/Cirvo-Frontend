import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Alert } from '@/components/ui/Alert'
import { Button } from '@/components/ui/Button'
import { Input } from '@/components/ui/Input'
import { Spinner } from '@/components/ui/Spinner'
import { usePendingOrganizations, useReviewOrganization, type PlatformOrganization } from '../api/platformApi'

/** Platform operator: approve or reject self-registered companies (SRS: platform super admin). */
export function PendingOrganizationsPage() {
  const { t } = useTranslation()
  const pending = usePendingOrganizations()

  return (
    <div className="space-y-4">
      <h1 className="text-2xl font-bold">{t('platform.title')}</h1>
      {pending.isPending && <Spinner className="text-brand-purple" />}
      {pending.isError && <Alert>{pending.error.message}</Alert>}
      {pending.data?.data.length === 0 && <p className="text-sm text-slate-500">{t('platform.empty')}</p>}
      <ul className="space-y-3">
        {pending.data?.data.map((organization) => (
          <OrganizationRow key={organization.id} organization={organization} />
        ))}
      </ul>
    </div>
  )
}

function OrganizationRow({ organization }: { organization: PlatformOrganization }) {
  const { t, i18n } = useTranslation()
  const review = useReviewOrganization()
  const [rejecting, setRejecting] = useState(false)
  const [reason, setReason] = useState('')

  return (
    <li className="rounded-lg border border-slate-200 bg-white p-4" data-testid="pending-organization">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <p className="font-semibold">{organization.name}</p>
          <p className="mt-1 text-sm text-slate-500">
            {t('platform.owner')}: {organization.owner?.name} · <span dir="ltr">{organization.owner?.phone}</span>
          </p>
          <p className="text-sm text-slate-500">
            {t('platform.students')}: {organization.expected_students} · {t('platform.registered')}:{' '}
            {new Date(organization.created_at).toLocaleDateString(i18n.resolvedLanguage)}
          </p>
        </div>
        {!rejecting && (
          <div className="flex gap-2">
            <Button loading={review.isPending} onClick={() => review.mutate({ slug: organization.slug, decision: 'approve' })}>
              {t('platform.approve')}
            </Button>
            <Button variant="outline" onClick={() => setRejecting(true)}>
              {t('platform.reject')}
            </Button>
          </div>
        )}
      </div>

      {rejecting && (
        <form
          className="mt-4 flex flex-wrap items-end gap-2"
          onSubmit={(event) => {
            event.preventDefault()
            review.mutate({ slug: organization.slug, decision: 'reject', reason })
          }}
        >
          <label className="flex-1 space-y-1 text-xs font-semibold text-slate-800">
            {t('platform.rejectReason')}
            <Input value={reason} onChange={(event) => setReason(event.target.value)} required minLength={3} />
          </label>
          <Button type="submit" variant="danger" loading={review.isPending}>
            {t('platform.confirmReject')}
          </Button>
          <Button variant="outline" onClick={() => setRejecting(false)}>
            {t('platform.cancel')}
          </Button>
        </form>
      )}

      {review.isError && <Alert className="mt-3">{review.error.message}</Alert>}
    </li>
  )
}
