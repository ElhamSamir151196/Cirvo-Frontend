import type { AuthUser } from '@/features/auth/types'
import type { Invitation, Member, MemberCounts } from '@/features/members/types'
import { tokenFixture, userFixture } from './auth'

export const ADMIN_PERMISSIONS = ['members.view', 'members.manage', 'settings.manage', 'audit.view', 'office.enter', 'messages.send']

/** A signed-in admin of "Bright Academy" (slug bright-academy). */
export const adminSession = (permissions = ADMIN_PERMISSIONS) => {
  const base = userFixture()
  const user: AuthUser = { ...base, memberships: [{ ...base.memberships[0]!, permissions }] }
  return tokenFixture({ user })
}

export const memberFixture = (overrides: Partial<Member> = {}): Member => ({
  id: '01980000-0000-7000-8000-0000000000m1',
  user: { id: '01980000-0000-7000-8000-0000000000u1', name: 'Layla Mansour', phone: '+201031933191', last_login_at: null },
  role: 'student',
  team: { id: '01980000-0000-7000-8000-0000000000t1', name: 'Frontend', slug: 'frontend' },
  status: 'active',
  is_owner: false,
  is_you: false,
  joined_at: '2026-12-18T10:00:00+00:00',
  ...overrides,
})

export const countsFixture = (overrides: Partial<MemberCounts> = {}): MemberCounts => ({
  all: 2,
  admins: 1,
  mentors: 0,
  students: 1,
  pending_invitations: 1,
  teams: 1,
  ...overrides,
})

export const invitationFixture = (overrides: Partial<Invitation> = {}): Invitation => ({
  id: '01980000-0000-7000-8000-0000000000i1',
  phone: '+201055550101',
  role: 'student',
  team: null,
  status: 'pending',
  invited_by: { id: 'u', name: 'Ali Hassan' },
  link: 'https://cirvo.test/invite/token-1',
  send_count: 1,
  last_sent_at: '2026-12-19T09:00:00+00:00',
  expires_at: '2026-12-26T09:00:00+00:00',
  created_at: '2026-12-19T09:00:00+00:00',
  ...overrides,
})

export const ok = <T,>(data: T, meta?: Record<string, unknown>, message: string | null = null) => ({ success: true, message, data, ...(meta ? { meta } : {}) })
