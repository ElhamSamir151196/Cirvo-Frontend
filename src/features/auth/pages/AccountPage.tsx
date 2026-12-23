import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Alert } from '@/components/ui/Alert'
import { ChangePasswordForm } from '../components/ChangePasswordForm'
import { useAuthStore } from '../store/authStore'

/** "My account", for everyone: who you are and your password. */
export function AccountPage() {
  const { t } = useTranslation('auth')
  const user = useAuthStore((s) => s.user)
  const [done, setDone] = useState(false)

  if (!user) return null

  return (
    <div className="max-w-xl space-y-6">
      <div>
        <h1 className="text-2xl font-bold">{t('account.title')}</h1>
        <p className="mt-1 text-sm text-slate-500">{t('account.subtitle')}</p>
      </div>

      <dl className="grid gap-4 rounded-2xl border border-slate-200 bg-white p-5 text-sm sm:grid-cols-2">
        <div>
          <dt className="text-slate-500">{t('account.name')}</dt>
          <dd className="mt-1 font-semibold">{user.name}</dd>
        </div>
        <div>
          <dt className="text-slate-500">{t('account.phone')}</dt>
          <dd className="mt-1 font-semibold">
            <span dir="ltr">{user.phone}</span>
          </dd>
        </div>
      </dl>

      <section className="space-y-4 rounded-2xl border border-slate-200 bg-white p-5">
        <div>
          <h2 className="font-semibold">{t('account.passwordTitle')}</h2>
          <p className="mt-1 text-sm text-slate-500">{t('account.passwordHint')}</p>
        </div>
        {done && <Alert tone="success">{t('account.done')}</Alert>}
        <ChangePasswordForm submitLabel={t('account.submit')} onDone={() => setDone(true)} />
      </section>
    </div>
  )
}
