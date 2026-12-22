import { useTranslation } from 'react-i18next'
import { useTheme } from '@/lib/theme/themeStore'
import { Icon } from './Icon'

/** Light / dark mode, for the whole app and the website. */
export function ThemeToggle() {
  const { t } = useTranslation()
  const { theme, toggle } = useTheme()
  const label = t(theme === 'dark' ? 'theme.light' : 'theme.dark')

  return (
    <button
      type="button"
      onClick={toggle}
      aria-label={label}
      title={label}
      className="inline-flex size-9 items-center justify-center rounded-lg text-slate-600 transition hover:bg-slate-100 hover:text-slate-900 focus-visible:outline-2 focus-visible:outline-brand-purple"
    >
      <Icon name={theme === 'dark' ? 'sun' : 'moon'} />
    </button>
  )
}
