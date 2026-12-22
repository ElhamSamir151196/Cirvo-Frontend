import { expect, test } from '@playwright/test'

/** Platform admin flow against a mocked API: overview → company → suspend with a reason. */

const admin = { id: 'ops', name: 'Ops', phone: '+201000000001', email: null, locale: 'en', is_super_admin: true, phone_verified_at: null, last_login_at: null, memberships: [] }
const at = '2026-12-20T10:00:00+00:00'
const ok = (data: unknown, meta?: unknown) => ({ json: { success: true, message: null, data, ...(meta ? { meta } : {}) } })
const onePage = { pagination: { current_page: 1, per_page: 15, total: 1, last_page: 1 } }

test('a platform admin finds a company and suspends it', async ({ page }) => {
  let status = 'active'
  let reason: unknown = null
  const company = () => ({
    id: 'o1', slug: 'mentorship-hq', name: 'Mentorship HQ', status, expected_students: '21-50', timezone: 'Africa/Cairo', locale: 'en',
    owner: { id: 'u1', name: 'Mona Adel', phone: '+201000000101' }, members_count: 3,
    stats: { members: { total: 3, active: 3 }, workspaces: 1, rooms: 4, last_activity_at: at },
    rejection_reason: null, suspension_reason: status === 'suspended' ? 'Unpaid invoice' : null,
    approved_at: at, rejected_at: null, suspended_at: null, created_at: at,
  })

  await page.addInitScript((user) => {
    localStorage.setItem('cirvo.auth', JSON.stringify({ state: { token: 't|secret', expiresAt: '2099-01-01T00:00:00Z', user }, version: 0 }))
    localStorage.setItem('cirvo.language', 'en')
  }, admin)
  await page.route('**/api/v1/auth/me', (route) => route.fulfill(ok(admin)))
  await page.route('**/api/v1/platform/overview', (route) =>
    route.fulfill(ok({ organizations: { total: 1, pending: 0, active: 1, rejected: 0, suspended: 0 }, users: { total: 4, active: 4, suspended: 0, new_last_7_days: 4 }, contact_messages: { new: 0 } })),
  )
  await page.route('**/api/v1/platform/audit-logs?**', (route) => route.fulfill(ok([], onePage)))
  await page.route('**/api/v1/platform/organizations?**', (route) =>
    route.fulfill(ok(route.request().url().includes('pending') ? [] : [company()], onePage)),
  )
  await page.route('**/api/v1/platform/organizations/mentorship-hq', (route) => route.fulfill(ok(company())))
  await page.route('**/api/v1/platform/organizations/mentorship-hq/suspend', (route) => {
    reason = route.request().postDataJSON()
    status = 'suspended'
    return route.fulfill(ok(company()))
  })

  await page.goto('/app')
  await expect(page).toHaveURL(/\/platform$/)
  await page.getByRole('navigation', { name: 'Main navigation' }).getByRole('link', { name: 'Companies' }).click()
  await page.getByRole('link', { name: 'Mentorship HQ' }).click()
  await page.getByRole('button', { name: 'Suspend' }).click()
  const dialog = page.getByRole('dialog')
  await dialog.getByLabel(/^Reason/).fill('Unpaid invoice')
  await dialog.getByRole('button', { name: 'Suspend' }).click()

  await expect(page.getByRole('button', { name: 'Reactivate' })).toBeVisible()
  await expect(page.getByText('Reason: Unpaid invoice')).toBeVisible()
  expect(reason).toEqual({ reason: 'Unpaid invoice' })
})
