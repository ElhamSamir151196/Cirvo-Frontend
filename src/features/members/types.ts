/** Mirrors the Laravel Member module resources (Backend README → "Members, invitations, teams…"). */
import type { OrganizationRole } from '@/features/auth/types'

export interface Team {
  id: string
  name: string
  slug: string
  members_count?: number
}

export interface Member {
  id: string
  user: { id: string; name: string; phone: string; last_login_at: string | null }
  role: OrganizationRole | null
  team: Team | null
  status: 'active' | 'suspended'
  is_owner: boolean
  is_you: boolean
  joined_at: string | null
}

export interface MemberCounts {
  all: number
  admins: number
  mentors: number
  students: number
  pending_invitations: number
  teams: number
}

export interface Invitation {
  id: string
  phone: string
  role: OrganizationRole
  team: Team | null
  status: 'pending' | 'expired' | 'accepted' | 'revoked'
  invited_by: { id: string; name: string } | null
  /** Same link as in the SMS; null when it no longer works, or for old invitations (resend to get one). */
  link: string | null
  send_count: number
  last_sent_at: string | null
  expires_at: string
  created_at: string | null
}

export interface InviteResult {
  invited: Invitation[]
  skipped: { phone: string; reason: 'already_member' | 'duplicate'; message: string }[]
}

export interface InvitationPreview {
  organization: { name: string; slug: string }
  role: OrganizationRole
  phone: string
  has_account: boolean
  expires_at: string
}

export interface MemberFilters {
  role?: string
  team?: string
  status?: string
  search?: string
  page?: number
}
