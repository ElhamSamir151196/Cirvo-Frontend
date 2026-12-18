import { useTranslation } from 'react-i18next'
import { connectedShare, formatDuration } from '../utils/format'

/** Connected time with a bar of the share of the scheduled time (not a productivity measure). */
export function ConnectedCell({ connected, scheduled }: { connected: number; scheduled: number }) {
  const { t } = useTranslation('attendance')
  const share = connectedShare(connected, scheduled)

  return (
    <div className="min-w-28">
      <span className="text-sm">{formatDuration(connected)}</span>
      <div
        className="mt-1 h-1.5 w-24 overflow-hidden rounded-full bg-slate-100"
        role="progressbar"
        aria-label={t('connectedShare')}
        aria-valuenow={share}
        aria-valuemin={0}
        aria-valuemax={100}
      >
        <div className="h-full rounded-full bg-linear-to-r from-brand-purple to-sky-400" style={{ width: `${share}%` }} />
      </div>
    </div>
  )
}
