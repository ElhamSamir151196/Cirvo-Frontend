/** Mirrors the Laravel Auth module resources (Backend README → "Authentication & organizations"). */

export type OrganizationStatus = 'pending' | 'active' | 'rejected' | 'suspended'
export type OrganizationRole = 'admin' | 'mentor' | 'student'

export interface OrganizationSummary {
  id: string
  slug: string
  name: string
  status: OrganizationStatus
  timezone: string
  locale: string
}

export interface Membership {
  id: string
  status: 'active' | 'suspended'
  role: OrganizationRole | null
  permissions: string[]
  joined_at: string | null
  organization: OrganizationSummary
}

export interface AuthUser {
  id: string
  name: string
  phone: string
  email: string | null
  locale: string
  is_super_admin: boolean
  /** The password was chosen by an admin: they must pick their own before anything else. */
  must_change_password?: boolean
  phone_verified_at: string | null
  last_login_at: string | null
  memberships: Membership[]
}

export interface AccessToken {
  token: string
  token_type: 'Bearer'
  expires_at: string | null
  session_id: string
  user: AuthUser
}

export interface LoginInput {
  phone: string
  country_code: string
  password: string
  device_name?: string
}

export interface RegisterCompanyInput {
  company_name: string
  name: string
  phone: string
  country_code: string
  password: string
  password_confirmation: string
  expected_students: string
  accept_terms: boolean
}

export interface ResetPasswordInput {
  phone: string
  country_code: string
  code: string
  password: string
  password_confirmation: string
}

/** Error codes the sign-in screen reacts to. */
export const ORGANIZATION_BLOCKED_CODES = ['organization_pending', 'organization_rejected', 'organization_suspended'] as const
