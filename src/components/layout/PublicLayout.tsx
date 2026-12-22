import { useTranslation } from 'react-i18next'
import { Outlet } from 'react-router'
import { LanguageSwitcher } from '@/components/ui/LanguageSwitcher'
import { ThemeToggle } from '@/components/ui/ThemeToggle'
import { useAppThemeClass } from '@/lib/theme/themeStore'
import { cn } from '@/lib/utils/cn'

/** Layout for pages that do not need a signed-in user (home, auth). */
export function PublicLayout() {
  const { t } = useTranslation()
  const themeClass = useAppThemeClass()

  return (
    <div className={cn('min-h-dvh bg-surface text-slate-900', themeClass)}>
      <header className="flex items-center justify-between px-6 py-4">
        <span className="text-xl font-bold text-indigo-700">{t('app.name')}</span>
        <div className="flex items-center gap-2">
          <LanguageSwitcher />
          <ThemeToggle />
        </div>
      </header>
      <main className="px-6 pb-12">
        <Outlet />
      </main>
    </div>
  )
}
