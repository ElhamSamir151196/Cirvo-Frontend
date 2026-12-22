import { expect, test, type Page, type WebSocketRoute } from '@playwright/test'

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

// A fake camera and microphone, always allowed.
test.use({ launchOptions: { args: ['--use-fake-ui-for-media-stream', '--use-fake-device-for-media-stream'] } })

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
    await expect(page.getByLabel('Link type')).toHaveValue('guest')
    if (process.env.SHOTS) await page.screenshot({ path: `${process.env.SHOTS}/create-link.png` })
    await page.getByLabel('Room', { exact: true }).selectOption('r2')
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
    let revoked = false
    await page.route('**/api/v1/guest-session', (route) =>
      route.fulfill(revoked ? { status: 410, json: { success: false, code: 'link_unavailable', message: 'This link was revoked.' } } : ok({ ...destination, guest, permissions })),
    )
    const room = { id: 'r2', slug: 'guest-booth', name: 'Guest booth', type: 'meeting', color: 'blue', is_private: false, capacity: null, area: { x: 1, y: 1, width: 4, height: 2 }, can_enter: true }
    await page.route('**/api/v1/guest-session/world', (route) =>
      route.fulfill(ok({ workspace: destination.workspace, version: 'v1', width: 6, height: 4, tile_size: 32, source: 'generated', collision: ['######', '#....#', '#....#', '######'], rooms: [room], furniture: [], spawn: { x: 2, y: 1 } })),
    )
    const guestHeaders: string[] = []
    await page.route('**/api/v1/guest-session/world/ticket', async (route) => {
      guestHeaders.push((await route.request().headerValue('x-guest-token')) ?? '')
      await route.fulfill(ok({ ticket: 'guest-ticket', expires_at: '2099-01-01T00:00:00Z', url: 'ws://world.test' }))
    })
    const sockets: WebSocketRoute[] = []
    let chats = 0
    await page.routeWebSocket('ws://world.test/**', (ws) => {
      sockets.push(ws)
      const person = (id: string, name: string, role: string, x: number) => ({ id, name, role, x, y: 1, dir: 'down', room: 'r2', status: 'available', idle: false, space: null })
      ws.onMessage((raw) => {
        const message = JSON.parse(String(raw))
        if (message.type === 'chat') ws.send(JSON.stringify({ type: 'chat', id: `c${++chats}`, from: 'g1', name: 'Nadia', room: 'r2', text: message.text, at: 1000 + chats }))
        if (message.type === 'auth') ws.send(JSON.stringify({ type: 'welcome', you: 'g1', version: 'v1', players: [person('g1', 'Nadia', 'guest', 2), person('u1', 'Ali Hassan', 'admin', 3)] }))
      })
    })

    await page.goto(`/g/${token}`)
    await expect(page.getByRole('heading', { name: 'Join Masar HQ as a guest' })).toBeVisible()
    await page.getByLabel('Your name').fill('Nadia')
    await page.getByRole('button', { name: 'Join' }).click()
    await expect(page.getByRole('heading', { name: "You're in, Nadia" })).toBeVisible()

    // Before entering: both off; turn the camera on, see the preview, leave the microphone off.
    await expect(page.getByRole('switch', { name: 'Microphone' })).not.toBeChecked()
    await page.getByRole('switch', { name: 'Camera' }).click()
    await expect.poll(() => page.getByLabel('Your camera preview').evaluate((video: HTMLVideoElement) => video.videoWidth)).toBeGreaterThan(0)

    await page.getByRole('button', { name: 'Enter the room' }).click()
    await expect(page.getByTestId('you-are-in')).toContainText('Guest booth')
    await expect(page.getByTestId('online-list')).toContainText('Ali Hassan')
    expect(new Set(guestHeaders)).toEqual(new Set(['guest-secret']))
    const bar = page.getByRole('toolbar', { name: 'Office controls' })
    await expect(bar.getByRole('button', { name: 'Camera' })).toHaveAttribute('aria-pressed', 'true')
    await expect(bar.getByRole('button', { name: 'Microphone' })).toHaveAttribute('aria-pressed', 'false')

    // Room chat: a new message shows on the button; typing WASD letters writes, it doesn't walk.
    sockets.at(-1)!.send(JSON.stringify({ type: 'chat', id: 'h1', from: 'u1', name: 'Ali Hassan', room: 'r2', text: 'Welcome, Nadia', at: 1000 }))
    await bar.getByRole('button', { name: 'Room chat, 1 new message' }).click()
    const chat = page.getByTestId('room-chat')
    await expect(chat).toContainText('Welcome, Nadia')
    await chat.getByLabel('Write a message').pressSequentially('was here')
    await page.keyboard.press('Enter')
    await expect(chat.getByRole('listitem').last()).toContainText('was here')
    await expect(chat.getByLabel('Write a message')).toHaveValue('')
    if (process.env.SHOTS) await page.screenshot({ path: `${process.env.SHOTS}/guest-chat.png` })
    await chat.getByRole('button', { name: 'Close chat' }).click()
    await expect(bar.getByRole('button', { name: 'Room chat', exact: true })).toHaveAttribute('aria-pressed', 'false')

    // Leaving goes back to the check page; then the host revokes the link while the guest is inside.
    await bar.getByRole('button', { name: 'Leave' }).click()
    await page.getByRole('button', { name: 'Enter the room' }).click()
    await expect(page.getByTestId('you-are-in')).toBeVisible()
    revoked = true
    await sockets.at(-1)!.close({ code: 4005, reason: 'access_ended' })
    await expect(page.getByRole('heading', { name: 'Your guest visit has ended' })).toBeVisible()
  })
})
