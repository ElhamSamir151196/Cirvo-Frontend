import type { ReactNode } from 'react'
import { Link } from 'react-router'
import { Icon } from '@/components/ui/Icon'

/** Label / value pairs of a details page. */
export function Details({ rows }: { rows: { label: string; value: ReactNode }[] }) {
  return (
    <dl className="grid gap-x-6 gap-y-3 text-sm sm:grid-cols-2">
      {rows.map(({ label, value }) => (
        <div key={label}>
          <dt className="text-xs text-slate-500">{label}</dt>
          <dd className="mt-0.5 font-medium break-words text-slate-900">{value ?? '—'}</dd>
        </div>
      ))}
    </dl>
  )
}

export function BackToList({ to, children }: { to: string; children: ReactNode }) {
  return (
    <Link to={to} className="inline-flex items-center gap-1.5 text-sm text-brand-600 hover:underline">
      <Icon name="arrow" className="size-4 rotate-180 rtl:rotate-0" />
      {children}
    </Link>
  )
}
