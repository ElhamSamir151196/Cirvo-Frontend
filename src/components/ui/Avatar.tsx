import { cn } from '@/lib/utils/cn'

const palette = ['bg-violet-100 text-violet-700', 'bg-sky-100 text-sky-700', 'bg-amber-100 text-amber-700', 'bg-emerald-100 text-emerald-700', 'bg-rose-100 text-rose-700']

const initials = (name: string) =>
  name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase())
    .join('')

/** Initials avatar; the color is stable per name. */
export function Avatar({ name, className }: { name: string; className?: string }) {
  const color = palette[[...name].reduce((sum, char) => sum + char.charCodeAt(0), 0) % palette.length]

  return (
    <span aria-hidden="true" className={cn('inline-flex size-8 shrink-0 items-center justify-center rounded-full text-xs font-semibold', color, className)}>
      {initials(name)}
    </span>
  )
}
