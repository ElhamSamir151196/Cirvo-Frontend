import { expect, test, type Page, type WebSocketRoute } from '@playwright/test'

/** Phase 8 flows against a mocked API and a fake world server: enter the office, see others, walk, get replaced. */

const organization = { id: 'o1', slug: 'mentorship-hq', name: 'Mentorship HQ', status: 'active', timezone: 'Africa/Cairo', locale: 'en' }
const user = {
  id: 'u-nour',
  name: 'Nour Khalil',
  phone: '+201001234567',
  email: null,
  locale: 'en',
  is_super_admin: false,
  phone_verified_at: null,
  last_login_at: null,
  memberships: [{ id: 'm1', status: 'active', role: 'student', permissions: ['messages.send', 'office.enter', 'schedules.view_own', 'attendance.view_own'], joined_at: null, organization }],
}
const ok = (data: unknown) => ({ json: { success: true, message: null, data } })

/**
 *   0123456789
 * 0 ##########
 * 1 #SSS#BBB.#   S = Studio A, B = Board room (private, locked for this student)
 * 2 #SSS#BBB.#
 * 3 #.......##
 * 4 ##########
 */
const world = {
  workspace: { id: 'w1', slug: 'mentorship-hq', name: 'Mentorship HQ' },
  version: 'v1',
  width: 10,
  height: 5,
  tile_size: 32,
  source: 'generated',
  collision: ['##########', '#...#....#', '#...#....#', '#.......##', '##########'],
  rooms: [
    { id: 'r-studio', slug: 'studio-a', name: 'Studio A', type: 'open', color: 'purple', is_private: false, capacity: null, area: { x: 1, y: 1, width: 3, height: 2 }, can_enter: true },
    { id: 'r-board', slug: 'board-room', name: 'Board room', type: 'meeting', color: 'blue', is_private: true, capacity: null, area: { x: 5, y: 1, width: 3, height: 2 }, can_enter: false },
  ],
  furniture: [{ kind: 'desk', x: 2, y: 1, width: 1, height: 1 }],
  spawn: { x: 4, y: 3 },
}
const player = (id: string, name: string, x: number, y: number, extra: Record<string, unknown> = {}) => ({
  id, name, role: 'student', x, y, dir: 'down', room: null, status: 'available', idle: false, ...extra,
})

async function signIn(page: Page, language = 'en') {
  await page.addInitScript(
    ([value, lang]) => {
      localStorage.setItem('cirvo.auth', JSON.stringify({ state: { token: 't|secret', expiresAt: '2099-01-01T00:00:00Z', user: value }, version: 0 }))
      localStorage.setItem('cirvo.language', lang as string)
    },
    [user, language] as const,
  )
  await page.route('**/api/v1/auth/me', (route) => route.fulfill(ok(user)))
  await page.route('**/api/v1/dashboard/me', (route) => route.fulfill({ status: 404, json: { success: false, message: 'n/a', code: 'not_found' } }))
  await page.route('**/api/v1/messages/unread', (route) => route.fulfill(ok({ total: 0 })))
  await page.route('**/api/v1/workspaces', (route) => route.fulfill(ok([{ id: 'w1', slug: 'mentorship-hq', name: 'Mentorship HQ', is_default: true }])))
  await page.route('**/api/v1/workspaces/mentorship-hq/world', (route) => route.fulfill(ok(world)))
  let tickets = 0
  await page.route('**/api/v1/workspaces/mentorship-hq/world/ticket', (route) =>
    route.fulfill(ok({ ticket: `ticket-${++tickets}`, expires_at: '2099-01-01T00:00:00Z', url: 'ws://world.test' })),
  )
}

/** A tiny authoritative world server: accepts moves onto free tiles and tells the client where everyone is. */
async function fakeWorld(page: Page) {
  const sockets: WebSocketRoute[] = []
  const moves: string[] = []
  await page.routeWebSocket('ws://world.test/**', (ws) => {
    sockets.push(ws)
    const me = player('u-nour', 'Nour Khalil', 4, 3)
    ws.onMessage((raw) => {
      const message = JSON.parse(String(raw))
      if (message.type === 'auth') {
        ws.send(JSON.stringify({ type: 'welcome', you: me.id, version: 'v1', players: [me, player('u-omar', 'Omar Haddad', 1, 3, { role: 'mentor', status: 'busy' })] }))
      }
      if (message.type === 'move') {
        moves.push(message.dir)
        const step = { up: [0, -1], down: [0, 1], left: [-1, 0], right: [1, 0] }[message.dir as 'up']
        const [x, y] = [me.x + step[0], me.y + step[1]]
        const room = world.rooms.find((r) => x >= r.area.x && x < r.area.x + r.area.width && y >= r.area.y && y < r.area.y + r.area.height)
        if (world.collision[y][x] === '#' || room?.can_enter === false) {
          ws.send(JSON.stringify({ type: 'rejected', seq: message.seq, reason: 'blocked', x: me.x, y: me.y }))
          return
        }
        Object.assign(me, { x, y, dir: message.dir, room: room?.id ?? null })
        ws.send(JSON.stringify({ type: 'moved', id: me.id, x, y, dir: message.dir, room: me.room, seq: message.seq }))
      }
      if (message.type === 'ping') ws.send(JSON.stringify({ type: 'pong' }))
    })
  })
  return { sockets, moves }
}

test.describe('Virtual office (e2e)', () => {
  test('a tab left open across a deployment reloads itself to get the new files', async ({ page }) => {
    await signIn(page)
    await fakeWorld(page)
    let requests = 0
    await page.route('**/OfficeCanvas*', (route) => (++requests === 1 ? route.fulfill({ status: 404, body: '' }) : route.continue()))
    await page.goto('/app/office')

    // The page loads twice here, which takes the dev server more than the usual 5 seconds on a busy machine.
    await expect(page.getByRole('application').or(page.locator('canvas')).first()).toBeVisible({ timeout: 20_000 })
    await expect(page.getByTestId('online-list')).toContainText('Omar Haddad')
    expect(requests).toBeGreaterThan(1)
  })

  test('a file that stays missing shows an error page, not an endless reload', async ({ page }) => {
    await signIn(page)
    await fakeWorld(page)
    let requests = 0
    await page.route('**/OfficeCanvas*', (route) => {
      requests++
      return route.fulfill({ status: 404, body: '' })
    })
    await page.goto('/app/office')

    // Loads twice as well, see above.
    await expect(page.getByRole('heading', { name: 'Something went wrong' })).toBeVisible({ timeout: 20_000 })
    await expect(page.getByRole('button', { name: 'Reload' })).toBeVisible()
    expect(requests).toBe(2)
  })

  test('a student enters, sees who is here and walks into a room', async ({ page }) => {
    await signIn(page)
    const server = await fakeWorld(page)
    await page.goto('/app/office')

    const online = page.getByTestId('online-list')
    await expect(online).toContainText('Omar Haddad')
    await expect(online).toContainText('Nour Khalil')
    await expect(page.getByTestId('you-are-in')).toContainText('Hallway')

    // Walk: one step left, then up into Studio A.
    for (const key of ['ArrowLeft', 'ArrowUp']) {
      await page.keyboard.press(key)
      await page.waitForTimeout(200)
    }
    await expect(page.getByTestId('you-are-in')).toContainText('Studio A')
    // On a busy machine a press can last long enough to count as holding the key: more steps, same way.
    expect(server.moves.filter((dir, index, all) => dir !== all[index - 1])).toEqual(['left', 'up'])

    if (process.env.SHOTS) await page.screenshot({ path: `${process.env.SHOTS}/office-en.png` })
  })

  test('walking up to someone opens a conversation; leaving it and walking away ends it', async ({ page }) => {
    await signIn(page)
    const server = await fakeWorld(page)
    const passes: string[] = []
    await page.route('**/api/v1/media/token', async (route) => {
      passes.push(route.request().postDataJSON().pass)
      await route.fulfill({ status: 503, json: { success: false, message: 'Audio and video are not configured yet.', code: 'media_unavailable' } })
    })
    await page.goto('/app/office')
    await expect(page.getByTestId('you-are-in')).toBeVisible()
    await expect(page.getByRole('button', { name: 'Share screen' })).toBeDisabled()

    const ws = server.sockets[0]!
    ws.send(JSON.stringify({ type: 'spaces', players: { 'u-nour': 'near-1', 'u-omar': 'near-1' } }))
    ws.send(JSON.stringify({ type: 'media', space: { id: 'near-1', kind: 'nearby', room: null, pass: 'pass-1' } }))

    const stage = page.getByTestId('media-stage')
    await expect(stage).toContainText('Talking with Omar Haddad')
    await expect(stage).toContainText("Audio and video aren't set up on this server")
    expect(passes).toEqual(['pass-1'])
    await expect(page.getByRole('button', { name: 'Microphone' })).toBeDisabled()

    await stage.getByRole('button', { name: 'Leave conversation' }).click()
    await expect(stage).toContainText('You left this conversation')
    await expect(stage.getByRole('button', { name: 'Join again' })).toBeVisible()

    ws.send(JSON.stringify({ type: 'media', space: null }))
    await expect(stage).toBeHidden()
  })

  test('opening the office elsewhere replaces this tab, and it can take it back', async ({ page }) => {
    await signIn(page)
    const server = await fakeWorld(page)
    await page.goto('/app/office')
    await expect(page.getByTestId('you-are-in')).toBeVisible()

    await server.sockets[0].close({ code: 4002, reason: 'replaced' })
    await expect(page.getByText('Open somewhere else')).toBeVisible()

    await page.getByRole('button', { name: 'Use it here' }).click()
    await expect(page.getByTestId('you-are-in')).toBeVisible()
    expect(server.sockets).toHaveLength(2)
  })

  test('works right-to-left in Arabic', async ({ page }) => {
    await signIn(page, 'ar')
    await fakeWorld(page)
    await page.goto('/app/office')
    await expect(page.locator('html')).toHaveAttribute('dir', 'rtl')
    await expect(page.getByRole('heading', { name: 'المكتب الافتراضي' })).toBeVisible()
    await expect(page.getByTestId('you-are-in')).toContainText('الممر')

    if (process.env.SHOTS) await page.screenshot({ path: `${process.env.SHOTS}/office-ar.png` })
  })
})
