import { useQuery } from '@tanstack/react-query'
import { useEffect } from 'react'
import { useTranslation } from 'react-i18next'
import { Link, useNavigate, useParams } from 'react-router'
import { Alert } from '@/components/ui/Alert'
import { Spinner } from '@/components/ui/Spinner'
import { errorMessage } from '@/features/auth/utils/serverErrors'
import { useOrganizationStore } from '@/features/organization/store/organizationStore'
import { publicLinksApi } from '../api/accessLinksApi'

/**
 * Private link `/w/{code}` (signed-in route: guests are sent to /login and come back).
 * The API answers only for members of the link's organization; the page then switches to it
 * and opens the office, walking to the link's room when it has one.
 */
export function PrivateLinkPage() {
  const { t } = useTranslation('links')
  const { code = '' } = useParams()
  const navigate = useNavigate()
  const selectOrganization = useOrganizationStore((s) => s.select)
  const destination = useQuery({ queryKey: ['private-link', code], queryFn: () => publicLinksApi.resolvePrivate(code), retry: false })

  const place = destination.data
  useEffect(() => {
    if (!place) return
    selectOrganization(place.organization.slug)
    const query = new URLSearchParams({ workspace: place.workspace.slug })
    if (place.room) query.set('room', place.room.slug)
    void navigate(`/app/office?${query}`, { replace: true })
  }, [place, selectOrganization, navigate])

  if (!destination.isError) {
    return (
      <div className="flex justify-center py-16">
        <Spinner className="size-6 text-brand-600" />
      </div>
    )
  }

  return (
    <div className="mx-auto max-w-lg space-y-4 rounded-2xl border border-slate-200 bg-white p-6">
      <h1 className="text-xl font-bold">{t('invalidTitle')}</h1>
      <Alert>{errorMessage(destination.error, '')}</Alert>
      <Link to="/app" className="inline-block text-sm font-medium text-brand-600 hover:underline">
        {t('privateLink.dashboard')}
      </Link>
    </div>
  )
}
