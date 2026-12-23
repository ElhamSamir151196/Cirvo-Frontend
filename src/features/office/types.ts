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
  /** The room's rules allow recording. */
  recording?: boolean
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
  role: 'admin' | 'mentor' | 'student' | 'guest' | null
  x: number
  y: number
  dir: Direction
  room: string | null
  status: PlayerStatus
  idle: boolean
  /** The conversation they are in (null = none). */
  space: string | null
  /** When they raised their hand (server time in ms); empty = it isn't raised. */
  hand?: number | null
}

/** The reactions the world server passes on. */
export const REACTIONS = ['👍', '❤️', '👏', '😂', '🎉', '😮'] as const
export type ReactionEmoji = (typeof REACTIONS)[number]

/** A reaction on screen now. */
export interface Reaction {
  key: number
  player: string
  emoji: ReactionEmoji
}

/** Your conversation, from the world server: trade `pass` for a media token. */
export interface MediaSpace {
  id: string
  kind: 'nearby' | 'room'
  room: string | null
  pass: string
}

export interface MediaPermissions {
  microphone: boolean
  camera: boolean
  screen_share: boolean
}

/** `POST /media/token`: join the LiveKit room `room` at `url` with `token`. */
export interface MediaToken {
  url: string
  token: string
  room: string
  identity: string
  space: string
  kind: 'nearby' | 'room'
  expires_at: string
  allowed: MediaPermissions
}

/** A message in a room, live only (the world server keeps nothing). */
export interface ChatMessage {
  id: string
  from: string
  name: string
  room: string
  text: string
  at: number
}

/** The room you are in is being recorded. */
export interface RoomRecording {
  room: string
  by: string
  name: string
  since: number
  /** The organization wants everyone to see a notice, not only the mark. */
  notice: boolean
}

export type RecordRefusal = 'no_room' | 'not_allowed' | 'busy'

export type ChatRefusal = 'no_room' | 'not_allowed' | 'too_fast'

/** The world server's limit. */
export const MAX_CHAT_LENGTH = 500

/** Messages from the world server (see the Cirvo-World README, "Protocol"). */
export type ServerMessage =
  | { type: 'welcome'; you: string; version: string; players: Player[] }
  | { type: 'joined'; player: Player }
  | { type: 'left'; id: string }
  | { type: 'moved'; id: string; x: number; y: number; dir: Direction; room: string | null; seq?: number }
  | { type: 'rejected'; seq: number; reason: 'blocked' | 'restricted' | 'too_fast'; x: number; y: number }
  | { type: 'presence'; id: string; status: PlayerStatus; idle: boolean }
  | { type: 'world_updated'; version: string }
  | { type: 'media'; space: MediaSpace | null }
  | { type: 'spaces'; players: Record<string, string | null> }
  | ({ type: 'chat' } & ChatMessage)
  | { type: 'chat_refused'; reason: ChatRefusal }
  | { type: 'recording'; recording: RoomRecording | null }
  | { type: 'record_refused'; reason: RecordRefusal }
  | { type: 'reaction'; id: string; emoji: ReactionEmoji }
  | { type: 'hand'; id: string; hand: number | null }
  | { type: 'access'; rooms: string[] }
  | { type: 'pong' }
  | { type: 'error'; code: string }
