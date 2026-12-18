import type { RoomColor } from '@/features/rooms/types'

/** Colors of the office map (the design's purple office on a dark navy background). */
export const MAP_COLORS = {
  background: 0x17123a,
  hall: 0xeeebfb,
  hallAlt: 0xe7e3f8,
  wallTop: 0xe4defb,
  wallFace: 0xb9aef0,
  wallEdge: 0x8f80e0,
  lockedTint: 0x2a2357,
  label: 0x3b2f87,
  wood: 0xb7793f,
  woodDark: 0x8a5728,
  screen: 0x1e293b,
  sofa: 0x7c6cf0,
  sofaDark: 0x5b4bd6,
  pot: 0x9a6b4a,
  leaf: 0x34b36a,
  leafDark: 0x1f8a4c,
  logo: 0x5b5bf0,
  logoGlow: 0x8ec5ff,
} as const

/** Room floors, light tints of the room colors chosen on the Rooms page. */
export const ROOM_FLOORS: Record<RoomColor, number> = {
  blue: 0xdbe8ff,
  purple: 0xe9e3ff,
  red: 0xffe1e1,
  teal: 0xd3f5f0,
  green: 0xdcf5e3,
  amber: 0xfdf0cf,
}

/** Avatar fills, in the same order as the initials avatars elsewhere in the app. */
export const AVATAR_FILLS = [0x8b5cf6, 0x0ea5e9, 0xf59e0b, 0x10b981, 0xf43f5e]

export const STATUS_COLORS = { available: 0x22c55e, busy: 0xef4444, idle: 0xf59e0b } as const
