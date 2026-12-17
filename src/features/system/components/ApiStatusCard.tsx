import { useTranslation } from 'react-i18next'
import { cn } from '@/lib/utils/cn'
import { useHealth } from '../api/health'

/** Shows whether the SPA can reach the Laravel API (used on the Phase 0 home page). */
export function ApiStatusCard() {
  const { t } = useTranslation()
  const { data, isPending, isError } = useHealth()

  const label = isPending ? t('system.checking') : isError ? t('system.offline') : t('system.online')

  return (
    <section
      aria-labelledby="api-status-title"
      className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm"
    >
      <h2 id="api-status-title" className="text-sm font-medium text-slate-500">
        {t('system.apiStatus')}
      </h2>
      <p className="mt-2 flex items-center gap-2 text-lg font-semibold text-slate-900">
        <span
          aria-hidden="true"
          className={cn(
            'size-2.5 rounded-full',
            isPending && 'bg-amber-400',
            isError && 'bg-red-500',
            data && 'bg-emerald-500',
          )}
        />
        <span data-testid="api-status">{label}</span>
      </p>
      {data && (
        <p className="mt-1 text-sm text-slate-500">{t('system.version', { version: data.version })}</p>
      )}
    </section>
  )
}
