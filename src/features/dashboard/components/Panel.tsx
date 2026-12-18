import type { ReactNode } from 'react'
import { cn } from '@/lib/utils/cn'

/** White card with a title row (and an optional action on the end side). */
export function Panel({ title, hint, action, children, className }: { title: string; hint?: string; action?: ReactNode; children: ReactNode; className?: string }) {
  return (
    <section className={cn('rounded-2xl border border-slate-200 bg-white p-5', className)}>
      <div className="mb-3 flex items-start justify-between gap-3">
        <div>
          <h2 className="font-semibold">{title}</h2>
          {hint && <p className="text-xs text-slate-500">{hint}</p>}
        </div>
        {action}
      </div>
      {children}
    </section>
  )
}

/** Up / down change against an earlier number, with the comparison spelled out for screen readers. */
export function Trend({ now, before, label, goodWhenUp = true }: { now: number; before: number; label: string; goodWhenUp?: boolean }) {
  const delta = now - before
  if (delta === 0) return <span className="text-slate-500">{label}</span>
  const good = delta > 0 === goodWhenUp

  return (
    <span>
      <span className={cn('font-medium', good ? 'text-emerald-700' : 'text-red-700')}>
        <span aria-hidden="true">{delta > 0 ? '▲' : '▼'}</span> {delta > 0 ? `+${delta}` : delta}
      </span>{' '}
      <span className="text-slate-500">{label}</span>
    </span>
  )
}
