import type { AccessLink } from '@/features/access-links/types'
import type { Room, Workspace } from '@/features/rooms/types'
import { ADMIN_PERMISSIONS } from './members'

export const OFFICE_ADMIN_PERMISSIONS = [...ADMIN_PERMISSIONS, 'workspaces.manage', 'rooms.manage', 'access_links.manage']

export const workspaceFixture = (overrides: Partial<Workspace> = {}): Workspace => ({
  id: '01980000-0000-7000-8000-0000000000w1',
  name: 'Masar HQ',
  slug: 'masar-hq',
  description: null,
  is_default: true,
  map: null,
  rooms_count: 2,
  ...overrides,
})

export const roomFixture = (overrides: Partial<Room> = {}): Room => ({
  id: '01980000-0000-7000-8000-0000000000r1',
  workspace_id: '01980000-0000-7000-8000-0000000000w1',
  name: 'Reception',
  slug: 'reception',
  type: 'lobby',
  color: 'blue',
  is_private: false,
  allow_guests: false,
  features: { microphone: true, camera: true, screen_share: true, recording: false },
  capacity: null,
  area: null,
  can_enter: true,
  members: [],
  ...overrides,
})

export const accessLinkFixture = (overrides: Partial<AccessLink> = {}): AccessLink => ({
  id: '01980000-0000-7000-8000-0000000000l1',
  type: 'private',
  name: 'Masar HQ',
  url: 'http://localhost:5173/w/abcdefgh1234',
  url_is_partial: false,
  status: 'active',
  workspace: { id: '01980000-0000-7000-8000-0000000000w1', name: 'Masar HQ', slug: 'masar-hq' },
  room: null,
  target_user: null,
  expires_at: null,
  max_uses: null,
  uses_count: 0,
  requires_approval: false,
  permissions: null,
  pending_guests_count: 0,
  created_by: 'Ali Hassan',
  created_at: '2026-12-19T09:00:00+00:00',
  ...overrides,
})
