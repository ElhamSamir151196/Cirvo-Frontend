import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Link, NavLink } from 'react-router'
import { Icon } from '@/components/ui/Icon'
import { Logo } from '@/components/ui/Logo'
import { useIsAuthenticated } from '@/features/auth/hooks/useAuth'
import { cn } from '@/lib/utils/cn'
import { useSiteTheme } from '../store/themeStore'

const LINKS = [
  { to: '/', key: 'home' },
  { to: '/features', key: 'features' },
  { to: '/about', key: 'about' },
  { to: '/pricing', key: 'pricing' },
  { to: '/security', key: 'security' },
  { to: '/help', key: 'help' },
] as const

const linkClass = ({ isActive }: { isActive: boolean }) =>
  cn('text-sm transition hover:text-site-ink', isActive ? 'font-medium text-brand-blue' : 'text-site-body')

export function SiteHeader() {
  const { t, i18n } = useTranslation('site')
  const signedIn = useIsAuthenticated()
  const { theme, toggle } = useSiteTheme()
  const [open, setOpen] = useState(false)
  const close = () => setOpen(false)

  const nav = LINKS.map((link) => (
    <NavLink key={link.key} to={link.to} end={link.to === '/'} className={linkClass} onClick={close}>
      {t(`nav.${link.key}`)}
    </NavLink>
  ))

  const actions = signedIn ? (
    <Link to="/app" className="inline-flex h-9 items-center rounded-md bg-brand-gradient px-4 text-sm font-medium text-white" onClick={close}>
      {t('nav.openApp')}
    </Link>
  ) : (
    <>
      <Link
        to="/login"
        className="inline-flex h-9 items-center rounded-md border border-site-line px-3 text-sm text-site-ink hover:bg-site-soft"
        onClick={close}
      >
        {t('nav.signIn')}
      </Link>
      <Link to="/register" className="inline-flex h-9 items-center rounded-md bg-brand-gradient px-4 text-sm font-medium text-white" onClick={close}>
        {t('nav.startFree')}
      </Link>
    </>
  )

  const iconButton = 'inline-flex size-9 items-center justify-center rounded-md bg-site-soft text-sm text-site-ink hover:brightness-95'

  return (
    <header className="sticky top-0 z-30 border-b border-site-line bg-site-page/90 backdrop-blur">
      <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-4 px-6">
        <Link to="/" aria-label="Cirvo" className="[&_span]:text-site-ink">
          <Logo className="text-lg" />
        </Link>

        <nav aria-label={t('nav.label')} className="hidden items-center gap-7 lg:flex">
          {nav}
        </nav>

        <div className="flex items-center gap-2">
          <button
            type="button"
            className={iconButton}
            aria-label={t('nav.languageLabel')}
            lang={i18n.resolvedLanguage === 'ar' ? 'en' : 'ar'}
            onClick={() => void i18n.changeLanguage(i18n.resolvedLanguage === 'ar' ? 'en' : 'ar')}
          >
            {i18n.resolvedLanguage === 'ar' ? 'EN' : 'ع'}
          </button>
          <button
            type="button"
            className={iconButton}
            aria-label={theme === 'dark' ? t('nav.lightMode') : t('nav.darkMode')}
            aria-pressed={theme === 'dark'}
            onClick={toggle}
          >
            <Icon name={theme === 'dark' ? 'sun' : 'moon'} />
          </button>
          <div className="hidden items-center gap-2 sm:flex">{actions}</div>
          <button
            type="button"
            className={cn(iconButton, 'lg:hidden')}
            aria-label={t('nav.menu')}
            aria-expanded={open}
            aria-controls="site-menu"
            onClick={() => setOpen((value) => !value)}
          >
            <Icon name={open ? 'close' : 'menu'} />
          </button>
        </div>
      </div>

      {open && (
        <div id="site-menu" className="border-t border-site-line px-6 py-4 lg:hidden">
          <nav aria-label={t('nav.label')} className="flex flex-col gap-3">
            {nav}
          </nav>
          <div className="mt-4 flex gap-2 sm:hidden">{actions}</div>
        </div>
      )}
    </header>
  )
}
