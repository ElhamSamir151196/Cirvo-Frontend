import type { ReactNode } from 'react'
import { cn } from '@/lib/utils/cn'

/** Summary card of the attendance screens; `dark` is the gradient "Punctuality rate" card. */
export function StatCard({ label, value, hint, dot, dark = false }: { label: string; value: ReactNode; hint?: ReactNode; dot?: string; dark?: boolean }) {
  return (
    <div
      className={cn(
        'rounded-2xl border p-4',
        dark ? 'border-transparent bg-linear-to-r from-[#1b1541] via-[#1d2a5c] to-[#0e6b84] text-white' : 'border-slate-200 bg-white',
      )}
    >
      <p className={cn('flex items-center gap-1.5 text-xs', dark ? 'text-white/80' : 'text-slate-500')}>
        {dot && <span className={cn('size-2 rounded-full', dot)} aria-hidden="true" />}
        {label}
      </p>
      <p className="mt-1.5 text-2xl font-bold">{value}</p>
      {hint && <p className={cn('mt-0.5 text-xs', dark ? 'text-white/80' : 'text-slate-500')}>{hint}</p>}
    </div>
  )
}
