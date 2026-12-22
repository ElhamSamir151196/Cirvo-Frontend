import { expect, test, type Page } from '@playwright/test'

/** Phase 10 flows against a mocked API: connect Google Drive, see the recordings, enter a guest link as yourself. */

const organization = { id: 'o1', slug: 'mentorship-hq', name: 'Mentorship HQ', status: 'active', timezone: 'Africa/Cairo', locale: 'en' }
const user = {
  id: 'u-hana',
  name: 'Hana Admin',
  phone: '+201001234567',
  email: null,
  locale: 'en',
  is_super_admin: false,
  phone_verified_at: null,
  last_login_at: null,
  memberships: [{ id: 'm1', status: 'active', role: 'admin', permissions: ['office.enter', 'recordings.view', 'recordings.create', 'settings.manage'], joined_at: null, organization }],
}
const ok = (data: unknown, meta?: unknown) => ({ json: { success: true, message: null, data, ...(meta ? { meta } : {}) } })
const recording = {
  id: 'rec-1',
  title: 'Board room',
  status: 'uploaded',
  error: null,
  room: { id: 'r1', name: 'Board room' },
  host: { id: 'u-hana', name: 'Hana Admin' },
  started_at: '2026-12-22T10:00:00+00:00',
  attempts: 1,
  duration_seconds: 2700,
  size_bytes: 52_428_800,
  uploaded_bytes: 52_428_800,
  drive_url: 'https://drive.google.com/file/d/x/view',
  waiting_for_host: false,
  is_host: true,
}

async function signIn(page: Page, language = 'en') {
  await page.addInitScript(
    ([value, lang]) => {
      localStorage.setItem('cirvo.auth', JSON.stringify({ state: { token: 't|secret', expiresAt: '2099-01-01T00:00:00Z', user: value }, version: 0 }))
      localStorage.setItem('cirvo.language', lang as string)
    },
    [user, language] as const,
  )
  await page.route('**/api/v1/**', (route) => route.fulfill({ status: 404, json: { success: false, message: 'n/a', code: 'not_found' } }))
  await page.route('**/api/v1/auth/me', (route) => route.fulfill(ok(user)))
  await page.route('**/api/v1/messages/unread', (route) => route.fulfill(ok({ total: 0 })))
}

test.describe('Recordings (e2e)', () => {
  test('an admin connects Google Drive and finds the recordings', async ({ page }) => {
    await signIn(page)
    let connected = false
    const callbacks: unknown[] = []
    await page.route('**/api/v1/recordings*', (route) => route.fulfill(ok([recording], { pagination: { current_page: 1, last_page: 1, per_page: 25, total: 1 } })))
    await page.route('**/api/v1/drive', (route) =>
      route.fulfill(ok({ available: true, status: connected ? 'connected' : null, folder: 'Cirvo Recordings', folder_name: 'Cirvo Recordings', email: connected ? 'team@example.test' : null })),
    )
    await page.route('**/api/v1/drive/connect', (route) => route.fulfill(ok({ url: `${new URL(page.url()).origin}/app/drive/callback?code=code-1&state=state-1` })))
    await page.route('**/api/v1/drive/callback', (route) => {
      callbacks.push(route.request().postDataJSON())
      connected = true
      return route.fulfill(ok({ available: true, status: 'connected', folder: 'Cirvo Recordings', folder_name: 'Cirvo Recordings', email: 'team@example.test' }))
    })

    await page.goto('/app/recordings')
    await expect(page.getByText('Board room')).toBeVisible()
    await expect(page.getByRole('link', { name: 'Open in Drive' })).toHaveAttribute('href', recording.drive_url)
    await page.getByRole('button', { name: 'Connect Google Drive' }).click()

    await expect(page.getByText('Google Drive, connected')).toBeVisible()
    await expect(page.getByText('team@example.test')).toBeVisible()
    expect(callbacks).toEqual([{ code: 'code-1', state: 'state-1' }])
  })

  test('a member who opens a guest link of their company can enter as themselves', async ({ page }) => {
    await signIn(page)
    const token = 'G'.repeat(40)
    await page.route(`**/api/v1/guest-links/${token}`, (route) =>
      route.fulfill(
        ok({
          organization: { id: 'o1', name: 'Mentorship HQ', slug: 'mentorship-hq' },
          workspace: { id: 'w1', name: 'Mentorship HQ', slug: 'main' },
          room: { id: 'r1', name: 'Board room', slug: 'board-room' },
          permissions: { microphone: true, camera: true, screen_share: false, chat: true },
          requires_approval: true,
          expires_at: null,
          spots_left: 3,
        }),
      ),
    )
    await page.goto(`/g/${token}`)
    await expect(page.getByLabel('Your name')).toBeVisible()
    await page.getByRole('button', { name: 'Enter as Hana Admin' }).click()

    await expect(page).toHaveURL(/\/app\/office\?workspace=main&room=board-room/)
  })
})
