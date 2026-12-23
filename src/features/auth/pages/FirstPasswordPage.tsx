import { useTranslation } from 'react-i18next'
import { Navigate, useLocation } from 'react-router'
import { ChangePasswordForm } from '../components/ChangePasswordForm'
import { useLogout } from '../hooks/useAuth'
import { useAuthStore } from '../store/authStore'

/** First sign-in of an account an admin made: their own password, then on to where they were going. */
export function FirstPasswordPage() {
  const { t } = useTranslation('auth')
  const location = useLocation()
  const logout = useLogout()
  const mustChange = useAuthStore((s) => s.user?.must_change_password === true)

  if (!mustChange) return <Navigate to={(location.state as { from?: string } | null)?.from ?? '/app'} replace />

  return (
    <div>
      <h1 className="text-2xl font-bold text-slate-900">{t('account.firstTitle')}</h1>
      <p className="mt-2 mb-6 text-sm text-slate-500">{t('account.firstBody')}</p>
      {/* Saving clears the flag, which moves on from this page. */}
      <ChangePasswordForm currentLabel={t('account.firstCurrent')} submitLabel={t('account.firstSubmit')} onDone={() => {}} />
      <button type="button" onClick={() => logout.mutate()} className="mt-4 text-sm font-medium text-slate-500 hover:underline">
        {t('actions.signOut')}
      </button>
    </div>
  )
}
