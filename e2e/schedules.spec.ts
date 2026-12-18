import { expect, test, type Page } from '@playwright/test'

/** Phase 4 flows against a mocked API: the admin Schedules calendar and a student's own schedule. */

const organization = { id: 'o1', slug: 'masar-hq', name: 'Masar HQ', status: 'active', timezone: 'Africa/Cairo', locale: 'en' }
const userWith = (role: string, permissions: string[]) => ({
  id: 'u1',
  name: 'Sara Al-Amri',
  phone: '+201001234567',
  email: null,
  locale: 'en',
  is_super_admin: false,
  phone_verified_at: null,
  last_login_at: null,
  memberships: [{ id: 'm1', status: 'active', role, permissions, joined_at: null, organization }],
})

const session = (overrides: Record<string, unknown> = {}) => ({
  id: 's1',
  schedule_id: 'c1',
  title: 'Frontend cohort',
  color: 'purple',
  date: '2026-11-28',
  start_time: '09:00',
  end_time: '13:00',
  starts_at: '2026-11-28T07:00:00Z',
  ends_at: '2026-11-28T11:00:00Z',
  status: 'scheduled',
  phase: 'done',
  cancel_reason: null,
  policy: { timezone: 'Africa/Cairo', start_time: '09:00', end_time: '13:00', grace_minutes: 10, minimum_attendance_percent: 80, break_minutes: 0 },
  room: null,
  members_count: 6,
  excused_count: 0,
  ...overrides,
})

const ok = (data: unknown, meta?: unknown, message: string | null = null) => ({ json: { success: true, message, data, ...(meta ? { meta } : {}) } })

async function signIn(page: Page, user: ReturnType<typeof userWith>) {
  // Tuesday 1 December 2026, 10:00 in Cairo.
  await page.clock.setFixedTime(new Date('2026-12-01T08:00:00Z'))
  await page.addInitScript((value) => {
    localStorage.setItem('cirvo.auth', JSON.stringify({ state: { token: 't|secret', expiresAt: '2099-01-01T00:00:00Z', user: value }, version: 0 }))
    localStorage.setItem('cirvo.language', 'en')
  }, user)
  await page.route('**/api/v1/auth/me', (route) => route.fulfill(ok(user)))
}

test.describe('Schedules (e2e)', () => {
  test('an admin creates a weekly schedule and sees it on the calendar', async ({ page }) => {
    await signIn(page, userWith('admin', ['members.view', 'settings.manage', 'schedules.manage']))
    const sessions = [session()]
    let created: Record<string, unknown> | null = null

    await page.route('**/api/v1/schedules/calendar?**', (route) => route.fulfill(ok(sessions, { holidays: [{ id: 'h1', date: '2026-12-03', name: 'Public holiday' }] })))
    await page.route('**/api/v1/organization/settings', (route) =>
      route.fulfill(ok({ name: 'Masar HQ', timezone: 'Africa/Cairo', locale: 'en', attendance: { grace_period_minutes: 10, minimum_attendance_percent: 80 }, preferences: {} })),
    )
    await page.route('**/api/v1/members?**', (route) =>
      route.fulfill(ok([{ id: 'm2', user: { id: 'u-omar', name: 'Omar Haddad', phone: '+201', last_login_at: null }, role: 'mentor', team: null, status: 'active', is_owner: false, is_you: false, joined_at: null }], { counts: {} })),
    )
    await page.route('**/api/v1/teams', (route) => route.fulfill(ok([])))
    await page.route('**/api/v1/schedules', async (route) => {
      created = route.request().postDataJSON() as Record<string, unknown>
      sessions.push(session({ id: 's2', schedule_id: 'c2', title: 'Office hours', color: 'pink', date: '2026-12-02', start_time: '14:00', end_time: '16:00', phase: 'upcoming' }))
      await route.fulfill({ status: 201, ...ok({ id: 'c2' }) })
    })

    await page.goto('/app')
    await page.getByRole('link', { name: 'Schedules' }).click()
    await expect(page.getByRole('heading', { name: 'Schedules' })).toBeVisible()
    await expect(page.getByText('Frontend cohort')).toBeVisible()
    await expect(page.getByText('Public holiday')).toBeVisible()

    await page.getByRole('button', { name: 'New schedule' }).click()
    const dialog = page.getByRole('dialog')
    await dialog.getByLabel('Session name').fill('Office hours')
    await dialog.getByRole('checkbox', { name: /Omar Haddad/ }).check()
    await dialog.getByLabel('Start', { exact: true }).fill('14:00')
    await dialog.getByLabel('End', { exact: true }).fill('16:00')
    await dialog.getByRole('button', { name: 'Create schedule' }).click()

    await expect(dialog).toBeHidden()
    expect(created).toMatchObject({ title: 'Office hours', start_time: '14:00', end_time: '16:00', user_ids: ['u-omar'], grace_minutes: 10 })
    await expect(page.getByText('Office hours')).toBeVisible()
  })

  test("a student sees only their own week in My schedule", async ({ page }) => {
    await signIn(page, userWith('student', ['office.enter', 'schedules.view_own', 'attendance.view_own']))
    await page.route('**/api/v1/my/sessions?**', (route) =>
      route.fulfill(ok([session(), session({ id: 's2', date: '2026-12-01', start_time: '18:00', end_time: '22:00', phase: 'upcoming' })], { holidays: [] })),
    )

    await page.goto('/app')
    await page.getByRole('link', { name: 'My schedule' }).click()
    await expect(page.getByRole('heading', { name: 'My schedule' })).toBeVisible()
    await expect(page.getByRole('link', { name: 'Schedules' })).toHaveCount(0)
    await expect(page.getByText('Frontend cohort')).toHaveCount(2)

    await page.goto('/app/schedules')
    await expect(page.getByRole('heading', { name: 'Schedules' })).toHaveCount(0)
  })
})
