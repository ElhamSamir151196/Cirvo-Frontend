import { expect, test, type Page } from '@playwright/test'

/** Phase 6 flows against a mocked API: admin overview, reports with an email schedule, a student's day. */

const organization = { id: 'o1', slug: 'masar-hq', name: 'Masar HQ', status: 'active', timezone: 'Africa/Cairo', locale: 'en' }
const userWith = (role: string, permissions: string[]) => ({
  id: 'u1',
  name: 'Mona Adel',
  phone: '+201001234567',
  email: null,
  locale: 'en',
  is_super_admin: false,
  phone_verified_at: null,
  last_login_at: null,
  memberships: [{ id: 'm1', status: 'active', role, permissions, joined_at: null, organization }],
})
const ok = (data: unknown, meta?: unknown, message: string | null = null) => ({ json: { success: true, message, data, ...(meta ? { meta } : {}) } })

const metrics = (overrides: Record<string, unknown> = {}) => ({
  sessions_scheduled: 20, sessions_counted: 20, sessions_attended: 19, on_time: 16, late: 3, partial: 0, absent: 1, excused: 0, pending_review: 0,
  attendance_rate: 95, punctuality_rate: 80, average_lateness_minutes: 6, scheduled_minutes: 4800, connected_minutes: 4560, left_early: 1, ...overrides,
})
const counts = { scheduled: 2, on_time: 6, late: 4, absent: 1, partial: 1, excused: 0, pending_review: 1 }

const session = {
  id: 's1', schedule_id: 'c1', title: 'Frontend cohort', color: 'purple', date: '2026-12-01', start_time: '10:25', end_time: '14:00',
  starts_at: '2026-12-01T08:25:00Z', ends_at: '2026-12-01T12:00:00Z', status: 'scheduled', phase: 'upcoming', cancel_reason: null,
  policy: { timezone: 'Africa/Cairo', start_time: '10:25', end_time: '14:00', grace_minutes: 10, minimum_attendance_percent: 80, break_minutes: 0 },
  room: { id: 'r1', name: 'Studio A', slug: 'studio-a' }, members_count: 8,
}

/** Weeks Sat → Fri, the last one being 28 Nov – 4 Dec 2026. */
const weekOf = (index: number, offset: number) => new Date(Date.UTC(2026, 10, 28 - (7 - index) * 7 + offset)).toISOString().slice(0, 10)

async function signIn(page: Page, user: ReturnType<typeof userWith>) {
  // Tuesday 1 December 2026, 10:00 in Cairo.
  await page.clock.setFixedTime(new Date('2026-12-01T08:00:00Z'))
  await page.addInitScript((value) => {
    localStorage.setItem('cirvo.auth', JSON.stringify({ state: { token: 't|secret', expiresAt: '2099-01-01T00:00:00Z', user: value }, version: 0 }))
    localStorage.setItem('cirvo.language', 'en')
  }, user)
  await page.route('**/api/v1/auth/me', (route) => route.fulfill(ok(user)))
  await page.route('**/api/v1/teams', (route) => route.fulfill(ok([{ id: 't1', name: 'Frontend', slug: 'frontend', members_count: 8 }, { id: 't2', name: 'Backend', slug: 'backend', members_count: 6 }])))
}

/** Pixels the document scrolls past the end of the app shell (blank space under the page). */
const blankSpaceBelow = (page: Page) =>
  page.evaluate(() => Math.round(document.documentElement.scrollHeight - document.getElementById('root')!.getBoundingClientRect().height))

test.describe('Reports & dashboards (e2e)', () => {
  test('an admin reads the overview, opens reports and schedules an email', async ({ page }) => {
    await signIn(page, userWith('admin', ['members.view', 'attendance.adjust', 'reports.view', 'reports.export']))
    let scheduled: Record<string, unknown> | null = null

    await page.route('**/api/v1/dashboard/overview?**', (route) =>
      route.fulfill(
        ok({
          date: '2026-12-01', expected: 14, present: 11, present_now: 11, counts, previous_counts: { ...counts, on_time: 4 },
          late: [{ record_id: 'r1', member: { id: 'u2', name: 'Karim Adel', phone: '+201000000003' }, session: 'Frontend cohort', counted_lateness_minutes: 15 }],
          absent: [{ record_id: 'r2', member: { id: 'u3', name: 'Hana Fouad', phone: '+201000000004' }, session: 'Backend cohort', counted_lateness_minutes: 0 }],
          needs_review: [], live: [{ id: 'u4', name: 'Layla Hassan', role: 'student', team: 'Frontend' }],
          punctuality: Array.from({ length: 14 }, (_, index) => ({ date: new Date(Date.UTC(2026, 10, 18 + index)).toISOString().slice(0, 10), on_time: 9 + (index % 3), late: index % 4, absent: index % 2 })),
          teams: [{ team: { name: 'Backend', slug: 'backend' }, punctuality_rate: 74 }, { team: { name: 'Frontend', slug: 'frontend' }, punctuality_rate: 88 }],
          week: { from: '2026-11-28', to: '2026-12-04' },
        }),
      ),
    )
    await page.route('**/api/v1/reports/attendance?**', (route) =>
      route.fulfill(
        ok({
          period: 'weekly', from: '2026-11-28', to: '2026-12-04', totals: metrics(),
          members: [
            { member: { id: 'u2', name: 'Karim Adel', role: 'student', team: { name: 'Frontend', slug: 'frontend' } }, ...metrics({ punctuality_rate: 65 }) },
            { member: { id: 'u4', name: 'Layla Hassan', role: 'student', team: { name: 'Frontend', slug: 'frontend' } }, ...metrics({ punctuality_rate: 95 }) },
          ],
          series: Array.from({ length: 8 }, (_, index) => ({ from: weekOf(index, 0), to: weekOf(index, 6), scheduled_minutes: 4800, connected_minutes: 4200 + index * 50, punctuality_rate: 70 + index * 2 })),
        }),
      ),
    )
    await page.route('**/api/v1/reports/schedules', async (route) => {
      if (route.request().method() === 'POST') {
        scheduled = route.request().postDataJSON() as Record<string, unknown>
        await route.fulfill({ status: 201, ...ok({ id: 'x', frequency: 'weekly', recipients: ['ops@masar.test'], team: null, next_run_at: '2026-12-05T05:00:00Z', last_sent_at: null }) })
        return
      }
      await route.fulfill(ok(scheduled ? [{ id: 'x', frequency: 'weekly', recipients: ['ops@masar.test'], team: null, next_run_at: '2026-12-05T05:00:00Z', last_sent_at: null }] : [], { deliveries: [] }))
    })

    await page.goto('/app')
    await expect(page.getByRole('heading', { name: 'Good morning, Mona' })).toBeVisible()
    await expect(page.getByText('of 14 expected')).toBeVisible()
    await expect(page.getByRole('link', { name: '+201000000003' })).toBeVisible()

    // A short window also makes the sidebar scroll; hidden labels must not stretch the page.
    await page.setViewportSize({ width: 1280, height: 400 })
    expect.soft(await blankSpaceBelow(page)).toBeLessThanOrEqual(1)
    await page.setViewportSize({ width: 1280, height: 720 })
    expect.soft(await blankSpaceBelow(page)).toBeLessThanOrEqual(1)

    await page.getByRole('link', { name: 'Reports' }).click()
    await expect(page.getByRole('heading', { name: 'Reports', exact: true })).toBeVisible()
    await expect(page.getByTestId('report-row')).toHaveCount(2)
    expect.soft(await blankSpaceBelow(page)).toBeLessThanOrEqual(1)

    await page.getByRole('button', { name: 'Email schedule' }).click()
    const dialog = page.getByRole('dialog')
    await dialog.getByLabel('Recipients').fill('ops@masar.test')
    await dialog.getByRole('button', { name: 'Schedule report' }).click()
    await expect(dialog.getByText('Report scheduled.')).toBeVisible()
    await expect(dialog.getByTestId('report-schedule')).toBeVisible()
    expect(scheduled).toEqual({ frequency: 'weekly', recipients: 'ops@masar.test' })
  })

  test('a student sees their next session and month on the home page', async ({ page }) => {
    await signIn(page, userWith('student', ['attendance.view_own', 'schedules.view_own', 'office.enter']))
    await page.route('**/api/v1/dashboard/me', (route) =>
      route.fulfill(
        ok({
          today: '2026-12-01', next_session: { ...session, hosts: ['Omar Haddad'] }, sessions_today: [session],
          month: { ...metrics({ attendance_rate: 92, late: 2, connected_minutes: 4260, scheduled_minutes: 4560 }), minimum_attendance_percent: 80 },
          sessions_left_this_week: 3, students: null,
        }),
      ),
    )

    await page.goto('/app')
    await expect(page.getByText('Your mentor is Omar Haddad.')).toBeVisible()
    await expect(page.getByText('in 25 min')).toBeVisible()
    await expect(page.getByText('92%')).toBeVisible()
    await expect(page.getByRole('link', { name: 'Reports' })).toHaveCount(0)
  })
})
