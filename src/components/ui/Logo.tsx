import { useId } from 'react'
import { cn } from '@/lib/utils/cn'

/** Cirvo mark: two concentric "C" arcs with the brand gradient. */
export function LogoMark({ className }: { className?: string }) {
  const id = useId()

  return (
    <svg viewBox="0 0 100 100" className={className} aria-hidden="true">
      <defs>
        <linearGradient id={id} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#8b6bff" />
          <stop offset="55%" stopColor="#3b82f6" />
          <stop offset="100%" stopColor="#22d3ee" />
        </linearGradient>
      </defs>
      <path d="M78 28 A38 38 0 1 0 78 72" fill="none" stroke={`url(#${id})`} strokeWidth="14" strokeLinecap="round" />
      <path d="M64 40 A17 17 0 1 0 64 60" fill="none" stroke={`url(#${id})`} strokeWidth="9" strokeLinecap="round" />
    </svg>
  )
}

export function Logo({ className, light = false }: { className?: string; light?: boolean }) {
  return (
    <span className={cn('inline-flex items-center gap-1.5 font-semibold', light ? 'text-white' : 'text-slate-900', className)}>
      <LogoMark className="size-5" />
      <span>cirvo</span>
    </span>
  )
}
