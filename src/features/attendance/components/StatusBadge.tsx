import { useTranslation } from 'react-i18next'
import { cn } from '@/lib/utils/cn'
import type { AttendanceRecord, AttendanceStatus } from '../types'
import { statusStyles } from './statusStyles'

/** Status pill; "Late" carries its counted minutes ("Late 4 min") like the design. */
export function StatusBadge({ status, lateness, final = true }: { status: AttendanceStatus; lateness?: number; final?: boolean }) {
  const { t } = useTranslation('attendance')
  const label = status === 'late' && lateness ? t('statusLate', { count: lateness }) : t(`status.${status}`)

  return (
    <span
      className={cn('inline-flex items-center gap-1.5 whitespace-nowrap rounded-full px-2 py-0.5 text-xs font-medium', statusStyles[status].pill)}
      title={final ? undefined : t('notFinal')}
    >
      <span className="size-1.5 rounded-full bg-current" aria-hidden="true" />
      {label}
      {!final && status !== 'scheduled' && <span className="sr-only">{t('notFinal')}</span>}
    </span>
  )
}

export function RecordStatus({ record }: { record: AttendanceRecord }) {
  return <StatusBadge status={record.status} lateness={record.counted_lateness_minutes} final={record.final} />
}
