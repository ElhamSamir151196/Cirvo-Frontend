export type RoomType = 'lobby' | 'open' | 'meeting' | 'focus' | 'guest'
/** Only rooms where everyone is in one conversation can be recorded (the server has the same rule). */
export const canRecordIn = (type: RoomType) => type === 'meeting' || type === 'guest'
export type RoomColor = 'blue' | 'purple' | 'red' | 'teal' | 'green' | 'amber'

export interface RoomFeatures {
  microphone: boolean
  camera: boolean
  screen_share: boolean
  recording: boolean
}

export interface Room {
  id: string
  workspace_id: string
  name: string
  slug: string
  type: RoomType
  color: RoomColor
  is_private: boolean
  allow_guests: boolean
  features: RoomFeatures
  capacity: number | null
  area: { x: number; y: number; width: number; height: number } | null
  can_enter?: boolean
  /** People allowed into a private room (room managers only). */
  members?: { id: string; name: string }[]
}

export interface Workspace {
  id: string
  name: string
  slug: string
  description: string | null
  is_default: boolean
  map: { width: number; height: number; tile_size: number } | null
  rooms_count?: number
}

export interface RoomRules {
  is_private: boolean
  allow_guests: boolean
  features: RoomFeatures
}
