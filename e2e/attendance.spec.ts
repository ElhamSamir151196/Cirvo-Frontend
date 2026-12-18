import { expect, test, type Page } from '@playwright/test'

/** Phase 5 flows against a mocked API: an admin corrects a record, a student reads their month. */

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

const record = (overrides: Record<string, unknown> = {}) => ({
  id: 'a1',
  member: { id: 'u2', name: 'Karim Adel', role: 'student', team: { name: 'Frontend', slug: 'frontend' } },
  session: { id: 's1', title: 'Frontend cohort', color: 'purple', date: '2026-12-01', start_time: '09:00', end_time: '13:00', timezone: 'Africa/Cairo', grace_minutes: 10, room: null },
  first_join: '09:15',
  first_join_at: '2026-12-01T07:15:00Z',
  last_leave_at: null,
  raw_lateness_minutes: 15,
  counted_lateness_minutes: 5,
  scheduled_minutes: 240,
  connected_minutes: 165,
  break_minutes: 0,
  idle_minutes: 0,
  disconnects: 1,
  status: 'late',
  review_reason: null,
  adjusted: false,
  final: false,
  pending_request: null,
  ...overrides,
})

const counts = (overrides: Record<string, number> = {}) => ({ scheduled: 0, on_time: 0, late: 1, absent: 0, partial: 0, excused: 0, pending_review: 0, ...overrides })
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

test.describe('Attendance (e2e)', () => {
  test("an admin corrects a member's attendance with a reason", async ({ page }) => {
    await signIn(page, userWith('admin', ['members.view', 'attendance.adjust', 'attendance.view_students', 'attendance.view_own', 'reports.export']))
    let current = record()
    let adjusted: Record<string, unknown> | null = null

    await page.route('**/api/v1/attendance?**', (route) => route.fulfill(ok([current], { date: '2026-12-01', counts: counts(current.status === 'late' ? {} : { late: 0, on_time: 1 }) })))
    await page.route('**/api/v1/attendance/correction-requests', (route) => route.fulfill(ok([])))
    await page.route('**/api/v1/attendance/records/a1', (route) => route.fulfill(ok({ ...current, adjustments: [] })))
    await page.route('**/api/v1/teams', (route) => route.fulfill(ok([{ id: 't1', name: 'Frontend', slug: 'frontend', members_count: 1 }])))
    await page.route('**/api/v1/attendance/records/a1/adjust', async (route) => {
      adjusted = route.request().postDataJSON() as Record<string, unknown>
      current = record({ status: 'on_time', first_join: '09:05', counted_lateness_minutes: 0, adjusted: true })
      await route.fulfill(ok(current, undefined, 'Attendance corrected.'))
    })

    await page.goto('/app')
    await page.getByRole('link', { name: "Today's attendance" }).click()
    await expect(page.getByRole('heading', { name: "Today's attendance" })).toBeVisible()
    await expect(page.getByText('Late 5 min')).toBeVisible()

    await page.getByRole('button', { name: 'Adjust attendance of Karim Adel' }).click()
    const dialog = page.getByRole('dialog')
    await dialog.getByLabel('First join').fill('09:05')
    await dialog.getByLabel('Reason (required)').fill('Building network outage, confirmed by IT')
    await dialog.getByRole('button', { name: 'Save correction' }).click()

    await expect(dialog).toBeHidden()
    await expect(page.getByTestId('attendance-row').getByText('On time')).toBeVisible()
    expect(adjusted).toEqual({ reason: 'Building network outage, confirmed by IT', first_join: '09:05' })
  })

  test('a student reads their month of attendance', async ({ page }) => {
    await signIn(page, userWith('student', ['office.enter', 'schedules.view_own', 'attendance.view_own']))
    await page.route('**/api/v1/my/attendance?**', (route) =>
      route.fulfill(
        ok(
          {
            month: '2026-12',
            summary: { sessions_counted: 1, sessions_attended: 1, punctuality_rate: 0, average_lateness_minutes: 5, connected_minutes: 165 },
            days: [{ date: '2026-12-01', status: 'late' }],
            sessions: [record()],
          },
          { previous: { sessions_counted: 0, sessions_attended: 0, punctuality_rate: null, average_lateness_minutes: null, connected_minutes: 0 } },
        ),
      ),
    )

    await page.goto('/app')
    await expect(page.getByRole('link', { name: "Today's attendance" })).toHaveCount(0)
    await page.getByRole('link', { name: 'My attendance' }).click()
    await expect(page.getByRole('heading', { name: 'My attendance' })).toBeVisible()
    await expect(page.getByText('December 2026')).toBeVisible()
    await expect(page.getByText('1 / 1')).toBeVisible()
    await expect(page.getByTestId('recent-session').getByText('Late 5 min')).toBeVisible()
  })
})
