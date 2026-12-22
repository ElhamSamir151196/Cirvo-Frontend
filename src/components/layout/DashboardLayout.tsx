import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Link, NavLink, Outlet, useNavigate } from 'react-router'
import { Avatar } from '@/components/ui/Avatar'
import { Icon } from '@/components/ui/Icon'
import { LanguageSwitcher } from '@/components/ui/LanguageSwitcher'
import { Logo } from '@/components/ui/Logo'
import { ThemeToggle } from '@/components/ui/ThemeToggle'
import { useLogout, useMe } from '@/features/auth/hooks/useAuth'
import { useAuthStore } from '@/features/auth/store/authStore'
import { UnreadBadge } from '@/features/messages/components/UnreadBadge'
import { NotificationBell } from '@/features/notifications/components/NotificationBell'
import { DriveNavCard } from '@/features/recordings/components/DriveNavCard'
import { RecordingUploads } from '@/features/recordings/components/RecordingUploads'
import { useCurrentMembership } from '@/features/organization/hooks/useCurrentMembership'
import { useAppThemeClass } from '@/lib/theme/themeStore'
import { cn } from '@/lib/utils/cn'
import { navigation, platformNavigation } from './navigation'
import { OrganizationSwitcher } from './OrganizationSwitcher'

const linkClasses = ({ isActive }: { isActive: boolean }) =>
  cn(
    'flex items-center gap-3 rounded-lg px-3 py-2 text-sm transition',
    isActive ? 'bg-brand-50 font-semibold text-brand-600' : 'text-slate-600 hover:bg-slate-100',
  )

/**
 * Signed-in shell from the dashboard design: sidebar (organization, sections filtered by the
 * current role's permissions, user card) + top bar. Screens of later phases appear as "soon".
 */
export function DashboardLayout() {
  const { t, i18n } = useTranslation(['common', 'auth'])
  const user = useAuthStore((s) => s.user)
  const { can, current, role } = useCurrentMembership()
  const logout = useLogout()
  const navigate = useNavigate()
  const themeClass = useAppThemeClass()
  const [menuOpen, setMenuOpen] = useState(false)
  const [now] = useState(() => new Date())
  useMe()

  if (!user) return null

  const today = new Intl.DateTimeFormat(i18n.resolvedLanguage, { weekday: 'long', month: 'long', day: 'numeric' }).format(now)
  const signOut = () => logout.mutate(undefined, { onSettled: () => void navigate('/login', { replace: true }) })

  const sidebar = (
    <nav aria-label={t('layout.mainNavigation')} className="flex h-full flex-col gap-5 overflow-y-auto p-4">
      <Link to="/app" className="px-2">
        <Logo />
      </Link>
      <OrganizationSwitcher />

      {navigation.map((section) => {
        const items = section.items.filter(
          (item) =>
            // A super admin without a company has the platform overview instead.
            !(item.to === '/app' && !current && user.is_super_admin) && [item.permission ?? []].flat().every((permission) => can(permission)) && !(item.unless && can(item.unless)),
        )
        if (items.length === 0) return null

        return (
          <div key={section.key} className="space-y-1">
            {section.key !== 'main' && <p className="px-3 text-xs font-semibold text-slate-400">{t(`nav.sections.${section.key}`)}</p>}
            {items.map((item) =>
              item.to ? (
                <NavLink key={item.key} to={item.to} end={item.to === '/app'} className={linkClasses} onClick={() => setMenuOpen(false)}>
                  <Icon name={item.icon} />
                  {t(`nav.${item.key}`)}
                  {item.badge === 'unreadMessages' && <UnreadBadge />}
                </NavLink>
              ) : (
                <span key={item.key} className="flex items-center gap-3 rounded-lg px-3 py-2 text-sm text-slate-400" aria-disabled="true">
                  <Icon name={item.icon} />
                  {t(`nav.${item.key}`)}
                  <span className="ms-auto rounded bg-slate-100 px-1.5 text-[10px] font-medium uppercase">{t('nav.soon')}</span>
                </span>
              ),
            )}
          </div>
        )
      })}

      {user.is_super_admin && (
        <div className="space-y-1">
          <p className="px-3 text-xs font-semibold text-slate-400">{t('nav.sections.platform')}</p>
          {platformNavigation.map((item) => (
            <NavLink key={item.key} to={item.to} end={item.to === '/platform'} className={linkClasses} onClick={() => setMenuOpen(false)}>
              <Icon name={item.icon} />
              {t(`nav.${item.key}`)}
            </NavLink>
          ))}
        </div>
      )}

      <div className="mt-auto space-y-3">
        {can('recordings.create') && <DriveNavCard />}
      </div>

      <div className="flex items-center gap-3 rounded-xl border border-slate-200 bg-white px-3 py-2.5">
        <Avatar name={user.name} />
        <span className="min-w-0 flex-1">
          <span className="block truncate text-sm font-semibold">{user.name}</span>
          <span className="block truncate text-xs text-slate-500">{role ? t(`home.roles.${role}`) : user.is_super_admin ? t('home.platform') : ''}</span>
        </span>
        <button
          type="button"
          onClick={signOut}
          disabled={logout.isPending}
          className="rounded-md p-1.5 text-slate-500 hover:bg-slate-100 hover:text-slate-900"
          title={t('auth:actions.signOut')}
        >
          <Icon name="logout" />
          <span className="sr-only">{t('auth:actions.signOut')}</span>
        </button>
      </div>
    </nav>
  )

  return (
    <div className={cn('min-h-dvh bg-surface text-slate-900 lg:grid lg:grid-cols-[16rem_1fr]', themeClass)}>
      <aside className="hidden border-e border-slate-200 bg-slate-50 lg:sticky lg:top-0 lg:block lg:h-dvh">{sidebar}</aside>

      {menuOpen && (
        <div className="fixed inset-0 z-40 lg:hidden">
          <button type="button" className="absolute inset-0 bg-black/40" aria-label={t('layout.closeMenu')} onClick={() => setMenuOpen(false)} />
          <aside className="absolute inset-y-0 start-0 w-72 bg-slate-50 shadow-xl">{sidebar}</aside>
        </div>
      )}

      <div className="min-w-0">
        <header className="flex items-center justify-between gap-4 border-b border-slate-200 bg-white px-4 py-3 lg:px-8">
          <div className="flex items-center gap-3">
            <button
              type="button"
              className="rounded-md p-2 text-slate-600 hover:bg-slate-100 lg:hidden"
              onClick={() => setMenuOpen(true)}
              aria-label={t('layout.openMenu')}
            >
              <svg viewBox="0 0 24 24" className="size-5" fill="none" stroke="currentColor" strokeWidth={2} aria-hidden="true">
                <path d="M4 6h16M4 12h16M4 18h16" />
              </svg>
            </button>
            <div>
              <p className="text-base font-semibold">{t('layout.dashboard')}</p>
              <p className="text-xs text-slate-500">{today}</p>
            </div>
          </div>
          <div className="flex shrink-0 items-center gap-1 sm:gap-2">
            <LanguageSwitcher />
            <ThemeToggle />
            {current && <NotificationBell />}
          </div>
        </header>
        <main className="px-4 py-6 lg:px-8 lg:py-8">
          <Outlet />
        </main>
      </div>
      <RecordingUploads />
    </div>
  )
}
