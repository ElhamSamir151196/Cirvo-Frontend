import { useTranslation } from 'react-i18next'
import { useAuthStore } from '@/features/auth/store/authStore'

/** Landing page after sign-in (temporary until the role dashboards in Phase 2). */
export function AppHomePage() {
  const { t } = useTranslation()
  const user = useAuthStore((s) => s.user)

  if (!user) return null

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold">{t('home.welcome', { name: user.name })}</h1>
        <p className="mt-1 text-sm text-slate-500">{t('home.comingSoon')}</p>
      </div>

      {user.memberships.length > 0 && (
        <section>
          <h2 className="text-sm font-semibold text-slate-700">{t('home.subtitle')}</h2>
          <ul className="mt-3 grid gap-3 sm:grid-cols-2">
            {user.memberships.map((membership) => (
              <li key={membership.id} className="rounded-lg border border-slate-200 bg-white p-4" data-testid="membership">
                <p className="font-semibold">{membership.organization.name}</p>
                <p className="mt-1 text-sm text-slate-500">
                  {membership.role ? t(`home.roles.${membership.role}`) : '—'} · {membership.organization.status}
                </p>
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  )
}
