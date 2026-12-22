export type AccessLinkType = 'private' | 'guest' | 'passwordless'
export type AccessLinkStatus = 'active' | 'used' | 'expired' | 'revoked'

export interface GuestPermissions {
  microphone: boolean
  camera: boolean
  screen_share: boolean
  chat: boolean
}

interface Named {
  id: string
  name: string
  slug: string
}

export interface AccessLink {
  id: string
  type: AccessLinkType
  name: string
  /** Full for private links; ends with "…" for secret links (the token is not stored). */
  url: string
  url_is_partial: boolean
  status: AccessLinkStatus
  workspace: Named
  room: Named | null
  target_user: { id: string; name: string } | null
  expires_at: string | null
  max_uses: number | null
  uses_count: number
  requires_approval: boolean
  permissions: GuestPermissions | null
  pending_guests_count?: number
  created_by?: string | null
  created_at: string
}

export interface AccessLinkStats {
  active: number
  guests_this_month: number
  revoked: number
}

export interface NewAccessLink {
  type: AccessLinkType
  workspace_id: string
  room_id?: string | null
  name?: string
  expires_at?: string
  max_uses?: number
  requires_approval?: boolean
  permissions?: GuestPermissions
  user_id?: string
  expires_in_minutes?: number
  send_sms?: boolean
}

export interface GuestSession {
  id: string
  display_name: string
  status: 'pending' | 'approved' | 'denied'
  /** In the room right now; `approved` only means they were let in. */
  is_inside?: boolean
  expires_at: string
  created_at: string
}

/** Where a link takes people (public endpoints). */
export interface LinkDestination {
  organization: Named
  workspace: Named
  room: Named | null
}

export interface GuestLinkPreview extends LinkDestination {
  requires_approval: boolean
  permissions: GuestPermissions
  expires_at: string | null
  spots_left: number | null
}

export interface JoinedGuest extends LinkDestination {
  guest: GuestSession
  token: string
  permissions: GuestPermissions
}
