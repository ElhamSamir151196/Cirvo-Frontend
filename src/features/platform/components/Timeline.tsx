import type { ReactNode } from 'react'
import { useTranslation } from 'react-i18next'
import { Button } from '@/components/ui/Button'
import { useFormatDate } from '../hooks/useFormatDate'

interface TimelineProps {
  children: ReactNode
  more?: boolean
  loadingMore?: boolean
  onMore?: () => void
}

export function Timeline({ children, more, loadingMore, onMore }: TimelineProps) {
  const { t } = useTranslation('platform')

  return (
    <>
      <ol className="relative space-y-5 border-s border-slate-200 ps-6">{children}</ol>
      {more && (
        <div className="mt-6 flex justify-center">
          <Button variant="outline" loading={loadingMore} onClick={onMore}>
            {t('loadMore')}
          </Button>
        </div>
      )}
    </>
  )
}

export function TimelineItem({ sentence, at, reason, detail }: { sentence: ReactNode; at: string; reason?: string | null; detail?: ReactNode }) {
  const { t } = useTranslation('platform')
  const format = useFormatDate()

  return (
    <li className="relative" data-testid="timeline-entry">
      <span className="absolute -start-[1.95rem] top-1.5 size-2.5 rounded-full border-2 border-white bg-brand-blue ring-2 ring-brand-blue/20" aria-hidden="true" />
      <p className="text-sm font-medium text-slate-900">{sentence}</p>
      <p className="mt-0.5 text-xs text-slate-500">
        <time dateTime={at}>{format(at, true)}</time>
        {detail && <> · {detail}</>}
      </p>
      {reason && <p className="mt-1 text-xs text-slate-500">{t('reason', { reason })}</p>}
    </li>
  )
}
