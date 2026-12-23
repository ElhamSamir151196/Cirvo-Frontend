import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Link, NavLink, Outlet, useNavigate } from 'react-router'
import { Avatar } from '@/components/ui/Avatar'
import { Icon } from '@/components/ui/Icon'
import { LanguageSwitcher } from '@/components/ui/LanguageSwitcher'
import { Logo, LogoMark } from '@/components/ui/Logo'
import { ThemeToggle } from '@/components/ui/ThemeToggle'
import { useLogout, useMe } from '@/features/auth/hooks/useAuth'
import { useAuthStore } from '@/features/auth/store/authStore'
import { UnreadBadge } from '@/features/messages/components/UnreadBadge'
import { NotificationBell } from '@/features/notifications/components/NotificationBell'
import { EntryRequestsPrompt } from '@/features/entry/components/EntryRequestsPrompt'
import { DriveNavCard } from '@/features/recordings/components/DriveNavCard'
import { RecordingUploads } from '@/features/recordings/components/RecordingUploads'
import { useCurrentMembership } from '@/features/organization/hooks/useCurrentMembership'
import { useAppThemeClass } from '@/lib/theme/themeStore'
import { cn } from '@/lib/utils/cn'
import { navigation, platformNavigation } from './navigation'
import { OrganizationSwitcher } from './OrganizationSwitcher'
import { useSidebar } from './sidebarStore'

const linkClasses = (compact: boolean) => ({ isActive }: { isActive: boolean }) =>
  cn(
    // `relative` keeps the hidden labels of the folded sidebar inside it.
    'relative flex items-center gap-3 rounded-lg px-3 py-2 text-sm transition',
    compact && 'justify-center',
    isActive ? 'bg-brand-50 font-semibold text-brand-600' : 'text-slate-600 hover:bg-slate-100',
  )

/** Name of a sidebar section; a thin line when the sidebar is folded. */
function SectionTitle({ compact, children }: { compact: boolean; children: string }) {
  if (compact) return <div role="separator" aria-label={children} className="mx-2 mb-2 border-t border-slate-200" />

  return <p className="px-3 text-xs font-semibold text-slate-400">{children}</p>
}

/**
 * Signed-in shell from the dashboard design: sidebar (organization, sections filtered by the
 * current role's permissions, user card) + top bar. Screens of later phases appear as "soon".
 * On desktop the sidebar folds to icons (names as tooltips) and the choice is remembered.
 */
export function DashboardLayout() {
  const { t, i18n } = useTranslation(['common', 'auth'])
  const user = useAuthStore((s) => s.user)
  const { can, current, role } = useCurrentMembership()
  const logout = useLogout()
  const navigate = useNavigate()
  const themeClass = useAppThemeClass()
  const [menuOpen, setMenuOpen] = useState(false)
  const { collapsed, toggle: toggleSidebar } = useSidebar()
  const [now] = useState(() => new Date())
  useMe()

  if (!user) return null

  const today = new Intl.DateTimeFormat(i18n.resolvedLanguage, { weekday: 'long', month: 'long', day: 'numeric' }).format(now)
  const signOut = () => logout.mutate(undefined, { onSettled: () => void navigate('/login', { replace: true }) })

  const renderSidebar = ({ compact = false, collapsible = false }: { compact?: boolean; collapsible?: boolean }) => (
    <nav aria-label={t('layout.mainNavigation')} className={cn('flex h-full flex-col gap-5 overflow-x-hidden overflow-y-auto py-4', compact ? 'px-2' : 'px-4')}>
      <div className={cn('flex items-center gap-2', compact ? 'flex-col' : 'justify-between')}>
        <Link to="/app" className="px-2" aria-label={compact ? 'cirvo' : undefined}>
          {compact ? <LogoMark className="size-6" /> : <Logo />}
        </Link>
        {collapsible && (
          <button
            type="button"
            onClick={toggleSidebar}
            aria-expanded={!compact}
            aria-label={t(compact ? 'layout.expandSidebar' : 'layout.collapseSidebar')}
            title={t(compact ? 'layout.expandSidebar' : 'layout.collapseSidebar')}
            className="rounded-md p-1.5 text-slate-500 hover:bg-slate-100 hover:text-slate-900"
          >
            <Icon name="sidebar" className="size-5 rtl:-scale-x-100" />
          </button>
        )}
      </div>
      <OrganizationSwitcher compact={compact} />

      {navigation.map((section) => {
        const items = section.items.filter(
          (item) =>
            // A super admin without a company has the platform overview instead.
            !(item.to === '/app' && !current && user.is_super_admin) && [item.permission ?? []].flat().every((permission) => can(permission)) && !(item.unless && can(item.unless)),
        )
        if (items.length === 0) return null

        return (
          <div key={section.key} className="space-y-1">
            {section.key !== 'main' && <SectionTitle compact={compact}>{t(`nav.sections.${section.key}`)}</SectionTitle>}
            {items.map((item) =>
              item.to ? (
                <NavLink key={item.key} to={item.to} end={item.to === '/app'} className={linkClasses(compact)} title={compact ? t(`nav.${item.key}`) : undefined} onClick={() => setMenuOpen(false)}>
                  <Icon name={item.icon} />
                  <span className={cn(compact && 'sr-only')}>{t(`nav.${item.key}`)}</span>
                  {item.badge === 'unreadMessages' && (
                    <span className={compact ? 'absolute end-0 -top-1' : 'ms-auto'}>
                      <UnreadBadge />
                    </span>
                  )}
                </NavLink>
              ) : (
                <span
                  key={item.key}
                  className={cn('relative flex items-center gap-3 rounded-lg px-3 py-2 text-sm text-slate-400', compact && 'justify-center')}
                  title={compact ? `${t(`nav.${item.key}`)} (${t('nav.soon')})` : undefined}
                  aria-disabled="true"
                >
                  <Icon name={item.icon} />
                  <span className={cn(compact && 'sr-only')}>{t(`nav.${item.key}`)}</span>
                  <span className={compact ? 'sr-only' : 'ms-auto rounded bg-slate-100 px-1.5 text-[10px] font-medium uppercase'}>{t('nav.soon')}</span>
                </span>
              ),
            )}
          </div>
        )
      })}

      {user.is_super_admin && (
        <div className="space-y-1">
          <SectionTitle compact={compact}>{t('nav.sections.platform')}</SectionTitle>
          {platformNavigation.map((item) => (
            <NavLink key={item.key} to={item.to} end={item.to === '/platform'} className={linkClasses(compact)} title={compact ? t(`nav.${item.key}`) : undefined} onClick={() => setMenuOpen(false)}>
              <Icon name={item.icon} />
              <span className={cn(compact && 'sr-only')}>{t(`nav.${item.key}`)}</span>
            </NavLink>
          ))}
        </div>
      )}

      <div className="mt-auto space-y-3">
        {!compact && can('recordings.create') && <DriveNavCard />}
      </div>

      <div
        className={cn('relative flex items-center rounded-xl border border-slate-200 bg-white py-2.5', compact ? 'flex-col gap-2 px-1' : 'gap-3 px-3')}
        title={compact ? user.name : undefined}
      >
        <Avatar name={user.name} />
        <span className={cn('min-w-0 flex-1', compact && 'sr-only')}>
          <span className="block truncate text-sm font-semibold">{user.name}</span>
          <span className="block truncate text-xs text-slate-500">{role ? t(`home.roles.${role}`) : user.is_super_admin ? t('home.platform') : ''}</span>
        </span>
        <NavLink
          to="/app/account"
          onClick={() => setMenuOpen(false)}
          title={t('nav.account')}
          className={({ isActive }) => cn('rounded-md p-1.5 hover:bg-slate-100 hover:text-slate-900', isActive ? 'text-brand-600' : 'text-slate-500')}
        >
          <Icon name="settings" />
          <span className="sr-only">{t('nav.account')}</span>
        </NavLink>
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
    <div className={cn('min-h-dvh bg-surface text-slate-900 lg:grid', collapsed ? 'lg:grid-cols-[4.5rem_1fr]' : 'lg:grid-cols-[16rem_1fr]', themeClass)}>
      <aside className="hidden border-e border-slate-200 bg-slate-50 lg:sticky lg:top-0 lg:block lg:h-dvh">{renderSidebar({ compact: collapsed, collapsible: true })}</aside>

      {menuOpen && (
        <div className="fixed inset-0 z-40 lg:hidden">
          <button type="button" className="absolute inset-0 bg-black/40" aria-label={t('layout.closeMenu')} onClick={() => setMenuOpen(false)} />
          <aside className="absolute inset-y-0 start-0 w-72 bg-slate-50 shadow-xl">{renderSidebar({})}</aside>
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
      {current && <EntryRequestsPrompt />}
    </div>
  )
}
