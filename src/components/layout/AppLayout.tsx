import { useTranslation } from 'react-i18next'
import { Link, Outlet, useNavigate } from 'react-router'
import { Button } from '@/components/ui/Button'
import { LanguageSwitcher } from '@/components/ui/LanguageSwitcher'
import { Logo } from '@/components/ui/Logo'
import { useLogout, useMe } from '@/features/auth/hooks/useAuth'
import { useAuthStore } from '@/features/auth/store/authStore'

/** Shell for signed-in pages. Role-based dashboards (sidebar per role) replace the body in Phase 2. */
export function AppLayout() {
  const { t } = useTranslation(['common', 'auth'])
  const user = useAuthStore((s) => s.user)
  const logout = useLogout()
  const navigate = useNavigate()
  useMe()

  return (
    <div className="min-h-dvh bg-surface text-slate-900">
      <header className="flex items-center justify-between gap-4 border-b border-slate-200 bg-white px-6 py-3">
        <Link to="/app">
          <Logo />
        </Link>
        <div className="flex items-center gap-4">
          {user?.is_super_admin && (
            <Link to="/platform/organizations" className="text-sm font-medium text-brand-600 hover:underline">
              {t('home.platform')}
            </Link>
          )}
          <LanguageSwitcher />
          <Button
            variant="outline"
            loading={logout.isPending}
            onClick={() => logout.mutate(undefined, { onSettled: () => void navigate('/login', { replace: true }) })}
          >
            {t('auth:actions.signOut')}
          </Button>
        </div>
      </header>
      <main className="mx-auto max-w-5xl px-6 py-8">
        <Outlet />
      </main>
    </div>
  )
}
