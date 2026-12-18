import { expect, test, type Page } from '@playwright/test'

/** Phase 3 flows against a mocked API: rooms, access links and the public guest link. */

const organization = { id: 'o1', slug: 'masar-hq', name: 'Masar HQ', status: 'active', timezone: 'Africa/Cairo', locale: 'en' }
const admin = {
  id: 'u1',
  name: 'Ali Hassan',
  phone: '+201001234567',
  email: null,
  locale: 'en',
  is_super_admin: false,
  phone_verified_at: null,
  last_login_at: null,
  memberships: [
    {
      id: 'm1',
      status: 'active',
      role: 'admin',
      permissions: ['members.view', 'members.manage', 'office.enter', 'workspaces.manage', 'rooms.manage', 'access_links.manage'],
      joined_at: null,
      organization,
    },
  ],
}
const workspace = { id: 'w1', name: 'Masar HQ', slug: 'masar-hq', description: null, is_default: true, map: null, rooms_count: 1 }
const room = (overrides: Record<string, unknown> = {}) => ({
  id: 'r1',
  workspace_id: 'w1',
  name: 'Lobby',
  slug: 'lobby',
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

const ok = (data: unknown, meta?: unknown, message: string | null = null) => ({ json: { success: true, message, data, ...(meta ? { meta } : {}) } })

async function signedInAsAdmin(page: Page) {
  await page.addInitScript((user) => {
    localStorage.setItem('cirvo.auth', JSON.stringify({ state: { token: 't|secret', expiresAt: '2099-01-01T00:00:00Z', user }, version: 0 }))
    localStorage.setItem('cirvo.language', 'en')
  }, admin)
  await page.route('**/api/v1/auth/me', (route) => route.fulfill(ok(admin)))
}

test.describe('Workspace & rooms (e2e)', () => {
  test('an admin creates a guest room, then a guest link for it', async ({ page }) => {
    await signedInAsAdmin(page)
    const rooms = [room()]
    let linkRequest: Record<string, unknown> | null = null

    await page.route('**/api/v1/workspaces', (route) => route.fulfill(ok([workspace])))
    await page.route('**/api/v1/workspaces/masar-hq/rooms', async (route) => {
      if (route.request().method() === 'POST') {
        const body = route.request().postDataJSON() as { name: string; allow_guests: boolean }
        rooms.push(room({ id: 'r2', name: body.name, slug: 'guest-booth', allow_guests: body.allow_guests, color: 'green' }))
        return route.fulfill({ status: 201, ...ok(rooms[1]) })
      }
      return route.fulfill(ok(rooms))
    })
    await page.route('**/api/v1/access-links?**', (route) => route.fulfill(ok([], { stats: { active: 0, guests_this_month: 0, revoked: 0 } })))
    await page.route('**/api/v1/invitations?**', (route) => route.fulfill(ok([])))
    await page.route('**/api/v1/members?**', (route) => route.fulfill(ok([], { counts: {} })))
    await page.route('**/api/v1/access-links', async (route) => {
      linkRequest = route.request().postDataJSON() as Record<string, unknown>
      await route.fulfill({
        status: 201,
        ...ok({
          link: { id: 'l1', type: 'guest', name: 'Guest booth', url: 'http://localhost/g/AbCd1234…', url_is_partial: true, status: 'active', workspace, room: rooms[1], max_uses: 20, uses_count: 0 },
          url: `http://localhost/g/AbCd1234${'x'.repeat(32)}`,
        }),
      })
    })

    await page.goto('/app')
    await page.getByRole('link', { name: 'Rooms' }).click()
    await expect(page.getByRole('heading', { name: 'Rooms' })).toBeVisible()
    await expect(page.getByText('Lobby')).toBeVisible()

    await page.getByRole('button', { name: 'New room' }).click()
    await page.getByLabel('Room name').fill('Guest booth')
    await page.getByLabel('Privacy').selectOption('guests')
    await page.getByRole('button', { name: 'Create room' }).click()
    await expect(page.getByText('Guests allowed')).toBeVisible()

    await page.getByRole('link', { name: 'Access links' }).click()
    await page.getByRole('button', { name: 'Create link' }).click()
    await page.getByLabel('Link type').selectOption('guest')
    await page.getByLabel('Destination').selectOption('r2')
    await page.getByRole('dialog').getByRole('button', { name: 'Create link' }).click()

    await expect(page.getByText('Link ready')).toBeVisible()
    await expect(page.getByLabel('Link', { exact: true })).toHaveValue(/\/g\/AbCd1234x{32}$/)
    expect(linkRequest).toMatchObject({ type: 'guest', room_id: 'r2', workspace_id: 'w1' })
  })

  test('a guest joins from a public link without an account', async ({ page }) => {
    const token = 'T'.repeat(40)
    const destination = {
      organization: { id: 'o1', name: 'Masar HQ', slug: 'masar-hq' },
      workspace: { id: 'w1', name: 'Masar HQ', slug: 'masar-hq' },
      room: { id: 'r2', name: 'Guest booth', slug: 'guest-booth' },
    }
    const permissions = { microphone: true, camera: true, screen_share: false, chat: true }
    const guest = { id: 'g1', display_name: 'Nadia', status: 'approved', expires_at: '2099-01-01T00:00:00Z', created_at: '2026-12-19T00:00:00Z' }

    await page.addInitScript(() => localStorage.setItem('cirvo.language', 'en'))
    await page.route(`**/api/v1/guest-links/${token}`, (route) =>
      route.fulfill(ok({ ...destination, permissions, requires_approval: false, expires_at: null, spots_left: 5 })),
    )
    await page.route(`**/api/v1/guest-links/${token}/join`, (route) => route.fulfill({ status: 201, ...ok({ ...destination, guest, token: 'guest-secret', permissions }) }))
    await page.route('**/api/v1/guest-session', (route) => route.fulfill(ok({ ...destination, guest, permissions })))

    await page.goto(`/g/${token}`)
    await expect(page.getByRole('heading', { name: 'Join Masar HQ as a guest' })).toBeVisible()
    await page.getByLabel('Your name').fill('Nadia')
    await page.getByRole('button', { name: 'Join' }).click()
    await expect(page.getByRole('heading', { name: "You're in, Nadia" })).toBeVisible()
  })
})
