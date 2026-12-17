import { useTranslation } from 'react-i18next'
import { Outlet } from 'react-router'
import { LanguageSwitcher } from '@/components/ui/LanguageSwitcher'

/** Layout for pages that do not need a signed-in user (home, auth). */
export function PublicLayout() {
  const { t } = useTranslation()

  return (
    <div className="min-h-dvh bg-slate-50 text-slate-900">
      <header className="flex items-center justify-between px-6 py-4">
        <span className="text-xl font-bold text-indigo-700">{t('app.name')}</span>
        <LanguageSwitcher />
      </header>
      <main className="px-6 pb-12">
        <Outlet />
      </main>
    </div>
  )
}
