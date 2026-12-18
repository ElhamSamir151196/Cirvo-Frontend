import { useQuery } from '@tanstack/react-query'
import { useEffect } from 'react'
import { useTranslation } from 'react-i18next'
import { Link, useParams } from 'react-router'
import { Alert } from '@/components/ui/Alert'
import { Spinner } from '@/components/ui/Spinner'
import { errorMessage } from '@/features/auth/utils/serverErrors'
import { useOrganizationStore } from '@/features/organization/store/organizationStore'
import { publicLinksApi } from '../api/accessLinksApi'

/**
 * Private link `/w/{code}` (signed-in route: guests are sent to /login and come back).
 * The API answers only for members of the link's organization; the page then switches to it.
 */
export function PrivateLinkPage() {
  const { t } = useTranslation('links')
  const { code = '' } = useParams()
  const selectOrganization = useOrganizationStore((s) => s.select)
  const destination = useQuery({ queryKey: ['private-link', code], queryFn: () => publicLinksApi.resolvePrivate(code), retry: false })

  const organizationSlug = destination.data?.organization.slug
  useEffect(() => {
    if (organizationSlug) selectOrganization(organizationSlug)
  }, [organizationSlug, selectOrganization])

  if (destination.isPending) {
    return (
      <div className="flex justify-center py-16">
        <Spinner className="size-6 text-brand-600" />
      </div>
    )
  }

  return (
    <div className="mx-auto max-w-lg space-y-4 rounded-2xl border border-slate-200 bg-white p-6">
      {destination.isError ? (
        <>
          <h1 className="text-xl font-bold">{t('invalidTitle')}</h1>
          <Alert>{errorMessage(destination.error, '')}</Alert>
        </>
      ) : (
        <>
          <h1 className="text-xl font-bold">{destination.data.room?.name ?? destination.data.workspace.name}</h1>
          <p className="text-sm text-slate-500">{t('privateLink.body', { organization: destination.data.organization.name, workspace: destination.data.workspace.name })}</p>
          <Alert tone="info">{t('guestEntry.officeSoon')}</Alert>
        </>
      )}
      <Link to="/app" className="inline-block text-sm font-medium text-brand-600 hover:underline">
        {t('privateLink.dashboard')}
      </Link>
    </div>
  )
}
