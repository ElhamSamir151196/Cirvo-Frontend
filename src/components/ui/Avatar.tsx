import { cn } from '@/lib/utils/cn'
import { avatarTone, initials } from './avatarTone'

const palette = ['bg-violet-100 text-violet-700', 'bg-sky-100 text-sky-700', 'bg-amber-100 text-amber-700', 'bg-emerald-100 text-emerald-700', 'bg-rose-100 text-rose-700']

/** Initials avatar; the color is stable per name. */
export function Avatar({ name, className }: { name: string; className?: string }) {
  const color = palette[avatarTone(name)]

  return (
    <span aria-hidden="true" className={cn('inline-flex size-8 shrink-0 items-center justify-center rounded-full text-xs font-semibold', color, className)}>
      {initials(name)}
    </span>
  )
}
