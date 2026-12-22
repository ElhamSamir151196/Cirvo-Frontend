import type { OrganizationRole, OrganizationStatus } from '@/features/auth/types'

/** Mirrors the Laravel SuperAdmin and Contact modules (Backend README → "Platform control and audit"). */

export type UserStatus = 'active' | 'suspended'

export interface PlatformOverviewData {
  organizations: Record<OrganizationStatus | 'total', number>
  users: { total: number; active: number; suspended: number; new_last_7_days: number }
  contact_messages: { new: number }
}

export interface PlatformOrganization {
  id: string
  slug: string
  name: string
  status: OrganizationStatus
  expected_students: string | null
  timezone: string
  locale: string
  owner: { id: string; name: string; phone: string } | null
  /** Sent with the list only. */
  members_count?: number
  /** Sent with the details only. `members` has `total` plus one number per status that has members. */
  stats?: { members: { total: number; active?: number; suspended?: number }; workspaces: number; rooms: number; last_activity_at: string | null }
  rejection_reason: string | null
  suspension_reason: string | null
  approved_at: string | null
  rejected_at: string | null
  suspended_at: string | null
  created_at: string | null
}

export interface PlatformUser {
  id: string
  name: string
  phone: string
  status: UserStatus
  is_super_admin: boolean
  locale: string
  suspension_reason: string | null
  suspended_at: string | null
  last_login_at: string | null
  created_at: string | null
  /** Sent with the list only. */
  organizations_count?: number
  /** Sent with the details only. */
  memberships?: {
    id: string
    status: 'active' | 'suspended'
    role: OrganizationRole | null
    joined_at: string | null
    organization: { id: string; slug: string; name: string; status: OrganizationStatus } | null
  }[]
  sessions?: { id: string; device_name: string; ip_address: string | null; user_agent: string | null; last_used_at: string | null; created_at: string | null }[]
}

export interface ContactMessage {
  id: string
  name: string
  organization: string | null
  email: string
  phone: string | null
  team_size: string
  message: string
  locale: string
  status: 'new' | 'handled'
  handled_by?: { id: string; name: string } | null
  handled_at: string | null
  created_at: string
}

/** What a super admin did. */
export interface PlatformAuditEntry {
  id: string
  action: string
  actor: { id: string | null; name: string | null } | null
  organization: { id: string; slug: string | null; name: string | null } | null
  target_user: { id: string; name: string | null } | null
  subject_label: string | null
  reason: string | null
  ip_address: string | null
  created_at: string
}

/** One entry of a company's or a person's own audit log (metadata only). */
export interface HistoryEntry {
  id: string
  action: string
  organization?: { id: string; slug: string; name: string } | null
  actor: { id: string; name: string | null } | null
  subject: { type: string; id: string; label: string | null } | null
  reason: string | null
  created_at: string
}
