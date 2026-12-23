import { useMutation } from '@tanstack/react-query'
import { useTranslation } from 'react-i18next'
import { Link, useNavigate, useParams } from 'react-router'
import { Alert } from '@/components/ui/Alert'
import { Button } from '@/components/ui/Button'
import { describeDevice } from '@/features/auth/api/authApi'
import { useAuthStore } from '@/features/auth/store/authStore'
import { errorMessage } from '@/features/auth/utils/serverErrors'
import { useOrganizationStore } from '@/features/organization/store/organizationStore'
import { publicLinksApi } from '../api/accessLinksApi'
import type { LinkDestination } from '../types'

/**
 * Passwordless link `/p/{token}`. Signing in needs a click on purpose: SMS apps and link scanners
 * open links to build previews, and an automatic sign-in would burn the single-use link.
 */
export function PasswordlessSignInPage() {
  const { t } = useTranslation(['links', 'auth'])
  const { token = '' } = useParams()
  const navigate = useNavigate()
  const signIn = useAuthStore((s) => s.signIn)
  const selectOrganization = useOrganizationStore((s) => s.select)

  const consume = useMutation({
    mutationFn: () => publicLinksApi.consumePasswordless(token, describeDevice()),
    onSuccess: (response) => {
      signIn(response.data)
      const destination = response.meta?.destination as LinkDestination | undefined
      if (destination) selectOrganization(destination.organization.slug)
      // Straight to the room the link was made for; a private room still asks an admin.
      const query = destination?.room && new URLSearchParams({ workspace: destination.workspace.slug, room: destination.room.slug })
      void navigate(query ? `/app/office?${query}` : '/app', { replace: true })
    },
  })

  return (
    <div className="space-y-5">
      <h1 className="text-2xl font-bold text-slate-900">{t('passwordless.title')}</h1>
      <p className="text-sm text-slate-500">{t('passwordless.subtitle')}</p>
      {consume.error && <Alert>{errorMessage(consume.error, '')}</Alert>}
      <Button fullWidth loading={consume.isPending} onClick={() => consume.mutate()}>
        {t('passwordless.submit')}
      </Button>
      {consume.error && (
        <div className="text-center">
          <Link to="/login" className="text-sm font-medium text-brand-600 hover:underline">
            {t('auth:actions.signIn')}
          </Link>
        </div>
      )}
    </div>
  )
}
