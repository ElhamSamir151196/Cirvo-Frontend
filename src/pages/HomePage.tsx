import { useTranslation } from 'react-i18next'
import { ApiStatusCard } from '@/features/system/components/ApiStatusCard'

/** Temporary Phase 0 page: proves routing, i18n/RTL and the API connection work. */
export function HomePage() {
  const { t } = useTranslation()

  return (
    <div className="mx-auto mt-12 max-w-xl space-y-6">
      <div>
        <h1 className="text-3xl font-bold">{t('app.name')}</h1>
        <p className="mt-1 text-slate-600">{t('app.tagline')}</p>
      </div>
      <ApiStatusCard />
    </div>
  )
}
