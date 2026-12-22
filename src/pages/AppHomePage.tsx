import { useTranslation } from 'react-i18next'
import { Navigate } from 'react-router'
import { useAuthStore } from '@/features/auth/store/authStore'
import { AdminOverview } from '@/features/dashboard/pages/AdminOverview'
import { MyDay } from '@/features/dashboard/pages/MyDay'
import { useCurrentMembership } from '@/features/organization/hooks/useCurrentMembership'

/** Home after sign-in: the admin overview, a member's "My day", the platform overview for a super admin without a company, or a plain welcome. */
export function AppHomePage() {
  const { t } = useTranslation()
  const user = useAuthStore((s) => s.user)
  const { current, can } = useCurrentMembership()

  if (!user) return null
  if (current && can('attendance.adjust')) return <AdminOverview />
  if (current && can('attendance.view_own')) return <MyDay />
  if (user.is_super_admin) return <Navigate to="/platform" replace />

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold">{t('home.welcome', { name: user.name })}</h1>
        <p className="mt-1 text-sm text-slate-500">{t('home.noDashboard')}</p>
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
