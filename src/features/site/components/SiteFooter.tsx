import { useTranslation } from 'react-i18next'
import { Link } from 'react-router'
import { Logo } from '@/components/ui/Logo'

const COLUMNS = [
  {
    key: 'product',
    links: [
      { key: 'virtualOffice', to: '/features' },
      { key: 'attendance', to: '/features#attendance' },
      { key: 'recordings', to: '/features#recordings' },
      { key: 'pricing', to: '/pricing' },
    ],
  },
  {
    key: 'company',
    links: [
      { key: 'about', to: '/about' },
      { key: 'careers', to: '/about#team' },
      { key: 'contact', to: '/contact' },
    ],
  },
  {
    key: 'trust',
    links: [
      { key: 'security', to: '/security' },
      { key: 'privacy', to: '/security#protect' },
      { key: 'terms', to: '/help' },
    ],
  },
] as const

const YEAR = new Date().getFullYear()

export function SiteFooter() {
  const { t } = useTranslation('site')

  return (
    <footer className="border-t border-site-line bg-site-page">
      <div className="mx-auto grid max-w-6xl gap-10 px-6 py-12 sm:grid-cols-2 lg:grid-cols-[2fr_1fr_1fr_1fr]">
        <div>
          <Link to="/" aria-label="Cirvo" className="[&_span]:text-site-ink">
            <Logo />
          </Link>
          <p className="mt-3 max-w-56 text-xs text-site-muted">{t('footer.tagline')}</p>
        </div>
        {COLUMNS.map((column) => (
          <div key={column.key}>
            <h2 className="text-sm font-semibold text-site-ink">{t(`footer.${column.key}`)}</h2>
            <ul className="mt-3 space-y-2">
              {column.links.map((link) => (
                <li key={link.key}>
                  <Link to={link.to} className="text-xs text-site-muted hover:text-site-ink">
                    {t(`footer.${link.key}`)}
                  </Link>
                </li>
              ))}
            </ul>
          </div>
        ))}
      </div>
      <p className="border-t border-site-line py-4 text-center text-xs text-site-muted">{t('footer.rights', { year: YEAR })}</p>
    </footer>
  )
}
