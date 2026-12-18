import { expect, test, type Page } from '@playwright/test'

/** Phase 7 flows against a mocked API: a student reads #general and replies; the badge follows unread. */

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
const ok = (data: unknown, meta?: unknown) => ({ json: { success: true, message: null, data, ...(meta ? { meta } : {}) } })

const conversation = (overrides: Record<string, unknown>) => ({
  id: 'c-general', kind: 'channel', name: 'general', slug: 'general', description: null, audience: 'everyone', team: null, is_default: true,
  other: null, last_seq: 3, last_read_seq: 0, unread_count: 3, last_message_at: '2026-12-01T16:10:00Z', ...overrides,
})
const message = (seq: number, body: string, author: { id: string; name: string }, at: string) => ({
  id: `m${seq}`, conversation_id: 'c-general', seq, body, author, client_id: null, created_at: at, edited_at: null, deleted: false,
})

async function signIn(page: Page) {
  // Tuesday 1 December 2026, 18:20 in Cairo.
  await page.clock.setFixedTime(new Date('2026-12-01T16:20:00Z'))
  await page.addInitScript((value) => {
    localStorage.setItem('cirvo.auth', JSON.stringify({ state: { token: 't|secret', expiresAt: '2099-01-01T00:00:00Z', user: value }, version: 0 }))
    localStorage.setItem('cirvo.language', 'en')
  }, user)
  await page.route('**/api/v1/auth/me', (route) => route.fulfill(ok(user)))
  await page.route('**/api/v1/dashboard/me', (route) => route.fulfill({ status: 404, json: { success: false, message: 'n/a', code: 'not_found' } }))
}

test.describe('Messages (e2e)', () => {
  test('a student reads #general and replies', async ({ page }) => {
    await signIn(page)
    let unread = 4
    const thread = [
      message(1, 'Good evening everyone, Studio A is open for the standup.', { id: 'u-omar', name: 'Omar Haddad' }, '2026-12-01T16:01:00Z'),
      message(2, 'On my way, walking over now 🚶', { id: 'u-sara', name: 'Sara Nabil' }, '2026-12-01T16:03:00Z'),
      message(3, 'Backend office hours moved to the Lounge today.', { id: 'u-laila', name: 'Laila Mansour' }, '2026-12-01T16:10:00Z'),
    ]

    await page.route('**/api/v1/messages/unread', (route) => route.fulfill(ok({ unread_total: unread })))
    await page.route('**/api/v1/messages/conversations', (route) =>
      route.fulfill(
        ok([
          conversation({ unread_count: unread > 1 ? 3 : 0 }),
          conversation({ id: 'c-frontend', name: 'Frontend', slug: 'frontend', is_default: false, team: { name: 'Frontend', slug: 'frontend' }, unread_count: 0 }),
          conversation({ id: 'c-mentors', name: 'Mentors', slug: 'mentors', is_default: false, audience: 'everyone', unread_count: 0 }),
          conversation({ id: 'c-laila', kind: 'direct', name: 'Laila Mansour', slug: null, audience: null, is_default: false, other: { id: 'u-laila', name: 'Laila Mansour' }, unread_count: 1 }),
          conversation({ id: 'c-sara', kind: 'direct', name: 'Sara Nabil', slug: null, audience: null, is_default: false, other: { id: 'u-sara', name: 'Sara Nabil' }, unread_count: 0 }),
        ]),
      ),
    )
    await page.route('**/api/v1/messages/conversations/c-general/messages?**', (route) => route.fulfill(ok(thread, { has_more: false, last_seq: thread.length })))
    await page.route('**/api/v1/messages/conversations/c-general/read', async (route) => {
      unread = 1
      await route.fulfill(ok({ last_read_seq: 3 }))
    })
    await page.route('**/api/v1/messages/conversations/c-general/messages', async (route) => {
      const body = route.request().postDataJSON() as { body: string; client_id: string }
      const sent = { ...message(4, body.body, { id: user.id, name: user.name }, '2026-12-01T16:20:00Z'), client_id: body.client_id }
      thread.push(sent)
      await route.fulfill({ status: 201, ...ok(sent) })
    })

    await page.goto('/app')
    await expect(page.getByTestId('unread-badge')).toHaveText('4')
    await page.getByRole('link', { name: /Messages/ }).click()

    await expect(page.getByRole('heading', { name: 'Messages', exact: true })).toBeVisible()
    await expect(page.getByTestId('thread-title')).toHaveText('# general')
    await expect(page.getByText('Backend office hours moved to the Lounge today.')).toBeVisible()
    await expect(page.getByTestId('unread-badge')).toHaveText('1')

    await page.getByLabel('Write a message').fill("Okay, I'll come to you after the session")
    await page.getByRole('button', { name: 'Send' }).click()
    await expect(page.getByText("Okay, I'll come to you after the session")).toBeVisible()
    await expect(page.getByLabel('Write a message')).toHaveValue('')
  })
})
