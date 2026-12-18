import type { RoomColor, RoomType } from '@/features/rooms/types'

export interface Area {
  x: number
  y: number
  width: number
  height: number
}

export interface WorldRoom {
  id: string
  slug: string
  name: string
  type: RoomType
  color: RoomColor
  is_private: boolean
  capacity: number | null
  area: Area
  can_enter: boolean
}

export type FurnitureKind = 'desk' | 'table' | 'sofa' | 'plant' | 'logo'

/** The walkable office (`GET /workspaces/{slug}/world`). `collision`: one row per string, `#` blocked. */
export interface WorldModel {
  workspace: { id: string; slug: string; name: string }
  version: string
  width: number
  height: number
  tile_size: number
  source: 'generated' | 'uploaded'
  collision: string[]
  rooms: WorldRoom[]
  furniture: (Area & { kind: FurnitureKind })[]
  spawn: { x: number; y: number }
}

export interface WorldTicket {
  ticket: string
  expires_at: string
  url: string
}

export type Direction = 'up' | 'down' | 'left' | 'right'
export type PlayerStatus = 'available' | 'busy'

export interface Player {
  id: string
  name: string
  role: 'admin' | 'mentor' | 'student' | null
  x: number
  y: number
  dir: Direction
  room: string | null
  status: PlayerStatus
  idle: boolean
}

/** Messages from the world server (see the Cirvo-World README, "Protocol"). */
export type ServerMessage =
  | { type: 'welcome'; you: string; version: string; players: Player[] }
  | { type: 'joined'; player: Player }
  | { type: 'left'; id: string }
  | { type: 'moved'; id: string; x: number; y: number; dir: Direction; room: string | null; seq?: number }
  | { type: 'rejected'; seq: number; reason: 'blocked' | 'restricted' | 'too_fast'; x: number; y: number }
  | { type: 'presence'; id: string; status: PlayerStatus; idle: boolean }
  | { type: 'world_updated'; version: string }
  | { type: 'pong' }
  | { type: 'error'; code: string }
