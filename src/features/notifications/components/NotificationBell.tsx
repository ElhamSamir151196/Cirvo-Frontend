import { useCallback, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Link } from 'react-router'
import { Icon, type IconName } from '@/components/ui/Icon'
import { Spinner } from '@/components/ui/Spinner'
import { GuestsModal } from '@/features/access-links/components/GuestsModal'
import type { AccessLink } from '@/features/access-links/types'
import { useDismiss } from '@/lib/hooks/useDismiss'
import { useNotifications, type Notification } from '../hooks/useNotifications'

const ICONS: Record<Notification['kind'], IconName> = { guests: 'users', session: 'calendar', corrections: 'attendance', messages: 'message' }
const PAGES = { session: '/app/office', corrections: '/app/attendance', messages: '/app/messages' } as const

/** The bell in the top bar. Waiting guests are let in right here, so a host in the office doesn't have to leave it. */
export function NotificationBell() {
  const { t } = useTranslation('notifications')
  const { items, loading } = useNotifications()
  const [open, setOpen] = useState(false)
  const [guestsOf, setGuestsOf] = useState<AccessLink | null>(null)
  const root = useRef<HTMLDivElement>(null)
  const close = useCallback(() => setOpen(false), [])
  useDismiss(open, root, close)
  const count = items.reduce((sum, item) => sum + item.count, 0)

  const text = (item: Notification) => {
    switch (item.kind) {
      case 'guests':
        return { title: t('guests', { count: item.count }), hint: item.link.name }
      case 'session':
        return { title: item.minutes > 0 ? t('sessionSoon', { count: item.minutes }) : t('sessionNow'), hint: item.session.title }
      case 'corrections':
        return { title: t('corrections', { count: item.count }), hint: t('correctionsHint') }
      case 'messages':
        return { title: t('messages', { count: item.count }), hint: t('messagesHint') }
    }
  }

  const row = 'flex w-full items-center gap-3 px-4 py-3 text-start hover:bg-slate-50 focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-brand-purple'

  return (
    <div ref={root} className="relative">
      <button
        type="button"
        onClick={() => setOpen(!open)}
        aria-label={count > 0 ? t('buttonCount', { count }) : t('title')}
        aria-expanded={open}
        title={t('title')}
        className="relative inline-flex size-9 items-center justify-center rounded-lg text-slate-600 transition hover:bg-slate-100 hover:text-slate-900 focus-visible:outline-2 focus-visible:outline-brand-purple"
      >
        <Icon name="bell" />
        {count > 0 && (
          <span aria-hidden="true" className="absolute -end-0.5 -top-0.5 min-w-4 rounded-full bg-red-500 px-1 text-center text-[10px] leading-4 font-semibold text-white">
            {count > 99 ? '99+' : count}
          </span>
        )}
      </button>

      {open && (
        <section aria-label={t('title')} className="absolute end-0 top-full z-30 mt-2 w-80 max-w-[calc(100vw-2rem)] overflow-hidden rounded-xl border border-slate-200 bg-white shadow-lg">
          <h2 className="border-b border-slate-100 px-4 py-3 text-sm font-semibold">{t('title')}</h2>
          {items.length === 0 && loading ? (
            <div className="flex justify-center py-6 text-brand-600">
              <Spinner />
            </div>
          ) : items.length === 0 ? (
            <p className="px-4 py-6 text-center text-sm text-slate-500">{t('empty')}</p>
          ) : (
            <ul className="max-h-96 divide-y divide-slate-100 overflow-y-auto">
              {items.map((item) => {
                const { title, hint } = text(item)
                const content = (
                  <>
                    <span className="inline-flex size-9 shrink-0 items-center justify-center rounded-full bg-brand-50 text-brand-600">
                      <Icon name={ICONS[item.kind]} />
                    </span>
                    <span className="min-w-0">
                      <span className="block text-sm font-medium">{title}</span>
                      <span className="block truncate text-xs text-slate-500">{hint}</span>
                    </span>
                  </>
                )
                return (
                  <li key={item.key}>
                    {item.kind === 'guests' ? (
                      <button
                        type="button"
                        className={row}
                        onClick={() => {
                          close()
                          setGuestsOf(item.link)
                        }}
                      >
                        {content}
                      </button>
                    ) : (
                      <Link to={PAGES[item.kind]} className={row} onClick={close}>
                        {content}
                      </Link>
                    )}
                  </li>
                )
              })}
            </ul>
          )}
        </section>
      )}

      {guestsOf && <GuestsModal link={guestsOf} onClose={() => setGuestsOf(null)} />}
    </div>
  )
}
