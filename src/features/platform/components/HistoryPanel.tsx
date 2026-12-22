import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Alert } from '@/components/ui/Alert'
import { Button } from '@/components/ui/Button'
import { Spinner } from '@/components/ui/Spinner'
import { errorMessage } from '@/features/auth/utils/serverErrors'
import { Panel } from '@/features/dashboard/components/Panel'
import { usePlatformHistory } from '../api/platformApi'
import type { HistoryEntry } from '../types'
import { Timeline, TimelineItem } from './Timeline'

/** Activity of a company or an account. Opening it is recorded, so it waits for a click. */
export function HistoryPanel({ kind, id }: { kind: 'organizations' | 'users'; id: string }) {
  const { t } = useTranslation('platform')
  const [open, setOpen] = useState(false)
  const history = usePlatformHistory(kind, id, open)
  const entries = history.data?.pages.flatMap((page) => page.items) ?? []

  return (
    <Panel title={t('history.title')} hint={t('history.hint')}>
      {!open ? (
        <Button variant="outline" onClick={() => setOpen(true)}>
          {t('history.show')}
        </Button>
      ) : history.isPending ? (
        <Spinner className="size-6 text-brand-600" />
      ) : history.isError ? (
        <Alert>{errorMessage(history.error, '')}</Alert>
      ) : entries.length === 0 ? (
        <p className="text-sm text-slate-500">{t('history.empty')}</p>
      ) : (
        <Timeline more={history.hasNextPage} loadingMore={history.isFetchingNextPage} onMore={() => void history.fetchNextPage()}>
          {entries.map((entry) => (
            <HistoryItem key={entry.id} entry={entry} />
          ))}
        </Timeline>
      )}
    </Panel>
  )
}

function HistoryItem({ entry }: { entry: HistoryEntry }) {
  const { t, i18n } = useTranslation('audit')
  const params = { actor: entry.actor?.name ?? t('someone'), subject: entry.subject?.label ?? '' }
  const sentence = i18n.exists(`audit:actions.${entry.action}`) ? t(`actions.${entry.action}`, params) : entry.action

  return <TimelineItem sentence={sentence} at={entry.created_at} reason={entry.reason} detail={entry.organization?.name} />
}
