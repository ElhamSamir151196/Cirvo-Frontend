import type { AccessToken, AuthUser } from '@/features/auth/types'

export const userFixture = (overrides: Partial<AuthUser> = {}): AuthUser => ({
  id: '01980000-0000-7000-8000-000000000001',
  name: 'Ali Hassan',
  phone: '+201001234567',
  email: null,
  locale: 'en',
  is_super_admin: false,
  phone_verified_at: null,
  last_login_at: null,
  memberships: [
    {
      id: '01980000-0000-7000-8000-000000000010',
      status: 'active',
      role: 'admin',
      permissions: ['members.manage', 'office.enter'],
      joined_at: '2026-12-18T10:00:00+00:00',
      organization: {
        id: '01980000-0000-7000-8000-000000000100',
        slug: 'bright-academy',
        name: 'Bright Academy',
        status: 'active',
        timezone: 'Africa/Cairo',
        locale: 'en',
      },
    },
  ],
  ...overrides,
})

export const tokenFixture = (overrides: Partial<AccessToken> = {}): AccessToken => ({
  token: '01980000-0000-7000-8000-00000000aaaa|secret',
  token_type: 'Bearer',
  expires_at: '2099-01-01T00:00:00+00:00',
  session_id: '01980000-0000-7000-8000-00000000aaaa',
  user: userFixture(),
  ...overrides,
})

export const errorBody = (code: string, message: string, errors?: Record<string, string[]>) => ({
  success: false,
  message,
  code,
  ...(errors ? { errors } : {}),
})
