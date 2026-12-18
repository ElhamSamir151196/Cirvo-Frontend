import { cn } from '@/lib/utils/cn'
import type { RoomColor } from '../types'

/** Card colors of the Rooms design: soft background + tile color. */
const roomColors: Record<RoomColor, { bg: string; tile: string }> = {
  blue: { bg: 'bg-sky-50', tile: 'text-sky-300' },
  purple: { bg: 'bg-violet-50', tile: 'text-violet-300' },
  red: { bg: 'bg-rose-50', tile: 'text-rose-300' },
  teal: { bg: 'bg-cyan-50', tile: 'text-cyan-300' },
  green: { bg: 'bg-emerald-50', tile: 'text-emerald-300' },
  amber: { bg: 'bg-amber-50', tile: 'text-amber-300' },
}

const TILES: [number, number][] = [
  [30, 38],
  [80, 26],
  [130, 38],
  [180, 26],
  [55, 58],
  [155, 58],
]

/** The isometric floor tiles on top of each room card. */
export function RoomIllustration({ color, className }: { color: RoomColor; className?: string }) {
  const palette = roomColors[color]

  return (
    <div className={cn('flex h-24 items-center justify-center', palette.bg, className)} aria-hidden="true">
      <svg viewBox="0 0 220 90" className={cn('h-20 w-full max-w-60', palette.tile)}>
        {TILES.map(([x, y]) => (
          <g key={`${x}-${y}`} transform={`translate(${x} ${y})`}>
            <path d="M0 8 L16 0 L32 8 L16 16 Z" fill="currentColor" opacity="0.9" />
            <path d="M0 8 L16 16 L16 19 L0 11 Z" fill="currentColor" opacity="0.55" />
            <path d="M32 8 L16 16 L16 19 L32 11 Z" fill="currentColor" opacity="0.7" />
          </g>
        ))}
      </svg>
    </div>
  )
}
