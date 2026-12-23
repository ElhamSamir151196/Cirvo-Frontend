import { useTranslation } from 'react-i18next'
import { Navigate, useLocation } from 'react-router'
import { Button } from '@/components/ui/Button'
import { ChangePasswordForm } from '../components/ChangePasswordForm'
import { offersFirstPassword, useAuthStore } from '../store/authStore'

/** First sign-in of an account an admin made: choose their own password or keep it for now, then on to where they were going. */
export function FirstPasswordPage() {
  const { t } = useTranslation('auth')
  const location = useLocation()
  const keepPassword = useAuthStore((s) => s.keepPassword)
  const offered = useAuthStore(offersFirstPassword)

  if (!offered) return <Navigate to={(location.state as { from?: string } | null)?.from ?? '/app'} replace />

  return (
    <div>
      <h1 className="text-2xl font-bold text-slate-900">{t('account.firstTitle')}</h1>
      <p className="mt-2 mb-6 text-sm text-slate-500">{t('account.firstBody')}</p>
      {/* Saving or keeping it clears the offer, which moves on from this page. */}
      <ChangePasswordForm currentLabel={t('account.firstCurrent')} submitLabel={t('account.firstSubmit')} onDone={() => {}} />
      <Button variant="outline" onClick={keepPassword} className="mt-3">
        {t('account.firstLater')}
      </Button>
      <p className="mt-3 text-xs text-slate-500">{t('account.firstLaterHint')}</p>
    </div>
  )
}
