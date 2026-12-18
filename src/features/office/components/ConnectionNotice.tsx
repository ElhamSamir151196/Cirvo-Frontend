import { useTranslation } from 'react-i18next'
import { Button } from '@/components/ui/Button'
import { Spinner } from '@/components/ui/Spinner'
import type { ConnectionStatus } from '../world/WorldConnection'

/** What the map shows while not walking in it: connecting, reconnecting, replaced, unavailable, left. */
export function ConnectionNotice({ status, onRetry }: { status: ConnectionStatus; onRetry: () => void }) {
  const { t } = useTranslation('office')
  if (status === 'online') return null

  const busy = status === 'connecting' || status === 'reconnecting'

  return (
    <div className="absolute inset-0 flex items-center justify-center bg-slate-950/40 p-6" role="status">
      <div className="max-w-sm rounded-2xl bg-white p-6 text-center shadow-xl">
        {busy && <Spinner className="mx-auto mb-3 size-6 text-brand-600" />}
        <p className="font-semibold text-slate-900">{t(`connection.${status}.title`)}</p>
        <p className="mt-1 text-sm text-slate-500">{t(`connection.${status}.body`)}</p>
        {!busy && (
          <Button className="mt-4" onClick={onRetry}>
            {t(`connection.${status}.action`)}
          </Button>
        )}
      </div>
    </div>
  )
}
