import type { ReactNode } from 'react'
import { useTranslation } from 'react-i18next'
import { Alert } from '@/components/ui/Alert'
import { Button } from '@/components/ui/Button'
import { Icon } from '@/components/ui/Icon'
import { Input } from '@/components/ui/Input'
import { Spinner } from '@/components/ui/Spinner'
import { errorMessage } from '@/features/auth/utils/serverErrors'
import type { Pagination } from '@/lib/api/types'
import { cn } from '@/lib/utils/cn'

interface ListCardProps {
  label: string
  statuses: string[]
  status: string
  search: string
  searchPlaceholder: string
  onChange: (key: 'status' | 'search' | 'page', value: string) => void
  query: { isPending: boolean; isError: boolean; error: unknown; data?: { items: unknown[]; pagination?: Pagination } }
  empty: string
  children: ReactNode
}

/** Frame of the platform lists: status filter, search, loading / error / empty states and paging. */
export function ListCard({ label, statuses, status, search, searchPlaceholder, onChange, query, empty, children }: ListCardProps) {
  const { t } = useTranslation('platform')
  const pagination = query.data?.pagination

  return (
    <section className="rounded-2xl border border-slate-200 bg-white">
      <div className="flex flex-wrap items-center gap-3 border-b border-slate-100 p-4">
        <div role="group" aria-label={label} className="flex flex-wrap rounded-lg border border-slate-200 p-1">
          {['', ...statuses].map((key) => (
            <button
              key={key}
              type="button"
              aria-pressed={status === key}
              onClick={() => onChange('status', key)}
              className={cn('rounded-md px-3 py-1.5 text-sm transition', status === key ? 'bg-slate-100 font-semibold text-slate-900' : 'text-slate-500 hover:text-slate-800')}
            >
              {t(`status.${key || 'all'}`)}
            </button>
          ))}
        </div>
        <div className="relative ms-auto w-full sm:w-72">
          <Icon name="search" className="absolute start-3 top-1/2 size-4 -translate-y-1/2 text-slate-400" />
          <Input
            type="search"
            aria-label={searchPlaceholder}
            placeholder={searchPlaceholder}
            className="ps-9"
            value={search}
            onChange={(event) => onChange('search', event.target.value)}
          />
        </div>
      </div>

      {query.isPending ? (
        <div className="flex justify-center p-10">
          <Spinner className="size-6 text-brand-600" />
        </div>
      ) : query.isError ? (
        <Alert className="m-4">{errorMessage(query.error, '')}</Alert>
      ) : query.data?.items.length === 0 ? (
        <p className="p-10 text-center text-sm text-slate-500">{empty}</p>
      ) : (
        <div className="overflow-x-auto">{children}</div>
      )}

      {pagination && pagination.last_page > 1 && (
        <div className="flex items-center justify-between border-t border-slate-100 px-4 py-3 text-sm">
          <span className="text-slate-500">{t('pagination.page', { page: pagination.current_page, pages: pagination.last_page })}</span>
          <div className="flex gap-2">
            <Button variant="outline" disabled={pagination.current_page <= 1} onClick={() => onChange('page', String(pagination.current_page - 1))}>
              {t('pagination.previous')}
            </Button>
            <Button variant="outline" disabled={pagination.current_page >= pagination.last_page} onClick={() => onChange('page', String(pagination.current_page + 1))}>
              {t('pagination.next')}
            </Button>
          </div>
        </div>
      )}
    </section>
  )
}

export function TableHead({ columns }: { columns: string[] }) {
  return (
    <thead>
      <tr className="border-b border-slate-100 text-xs text-slate-500">
        {columns.map((column) => (
          <th key={column} scope="col" className="px-4 py-3 text-start font-medium">
            {column}
          </th>
        ))}
      </tr>
    </thead>
  )
}
