import { expect, test, type Page } from '@playwright/test'

/** Admin flows of Phase 2 against a mocked API (no Laravel needed). */

const organization = { id: 'o1', slug: 'bright-academy', name: 'Bright Academy', status: 'active', timezone: 'Africa/Cairo', locale: 'en' }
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
      permissions: ['members.view', 'members.manage', 'settings.manage', 'audit.view'],
      joined_at: null,
      organization,
    },
  ],
}

const layla = {
  id: 'm2',
  user: { id: 'u2', name: 'Layla Mansour', phone: '+201031933191', last_login_at: null },
  role: 'student',
  team: null,
  status: 'active',
  is_owner: false,
  is_you: false,
  joined_at: null,
}

const ok = (data: unknown, meta?: unknown, message: string | null = null) => ({ json: { success: true, message, data, ...(meta ? { meta } : {}) } })

/** Puts a signed-in admin session in localStorage, as the app does after login. */
async function signedInAsAdmin(page: Page) {
  await page.addInitScript((user) => {
    localStorage.setItem('cirvo.auth', JSON.stringify({ state: { token: 't|secret', expiresAt: '2099-01-01T00:00:00Z', user }, version: 0 }))
    localStorage.setItem('cirvo.language', 'en')
  }, admin)
  await page.route('**/api/v1/auth/me', (route) => route.fulfill(ok(admin)))
}

test.describe('Members & organization (e2e)', () => {
  test('an admin opens Members from the sidebar, promotes a student and invites by SMS', async ({ page }) => {
    await signedInAsAdmin(page)
    let role = 'student'
    let invited: unknown = null

    await page.route('**/api/v1/members?**', (route) =>
      route.fulfill(
        ok([{ ...layla, role }], {
          counts: { all: 1, admins: 0, mentors: role === 'mentor' ? 1 : 0, students: role === 'student' ? 1 : 0, pending_invitations: 0, teams: 0 },
          pagination: { current_page: 1, per_page: 25, total: 1, last_page: 1 },
        }),
      ),
    )
    await page.route('**/api/v1/teams', (route) => route.fulfill(ok([])))
    await page.route('**/api/v1/members/m2', async (route) => {
      role = (route.request().postDataJSON() as { role: string }).role
      await route.fulfill(ok({ ...layla, role }, undefined, 'Member updated.'))
    })
    await page.route('**/api/v1/invitations', async (route) => {
      invited = route.request().postDataJSON()
      await route.fulfill({ status: 201, json: { success: true, message: '1 invitation sent.', data: { invited: ['0101', '0202'].map((n) => ({ id: n, phone: `+20105555${n}`, link: `https://cirvo.test/invite/${n.repeat(12)}` })), skipped: [] } } })
    })

    await page.goto('/app')
    await page.getByRole('link', { name: 'Members' }).click()
    await expect(page).toHaveURL(/\/app\/members$/)
    await expect(page.getByRole('heading', { name: 'Members' })).toBeVisible()

    await page.getByLabel('Role of Layla Mansour').selectOption('mentor')
    await expect(page.getByLabel('Role of Layla Mansour')).toHaveValue('mentor')
    expect(role).toBe('mentor')

    await page.getByRole('button', { name: 'Invite member' }).click()
    await page.getByLabel('Phone numbers, one per line').fill('010 5555 0101\n011 5555 0202')
    await page.getByRole('button', { name: 'Send invitation' }).click()
    await expect(page.getByText('1 invitation sent.')).toBeVisible()
    await expect(page.getByTestId('invite-link')).toHaveCount(2)
    await expect(page.getByRole('button', { name: 'Copy', exact: true }).last()).toBeInViewport()
    if (process.env.SHOTS) await page.screenshot({ path: `${process.env.SHOTS}/invite-links.png` })
    expect(invited).toMatchObject({ phones: ['010 5555 0101', '011 5555 0202'], role: 'student', country_code: 'EG' })
  })

  test('the audit log reads like the design', async ({ page }) => {
    await signedInAsAdmin(page)
    await page.route('**/api/v1/audit-logs?**', (route) =>
      route.fulfill(
        ok(
          [
            {
              id: 'a1',
              action: 'member.role_changed',
              actor: { id: 'u1', name: 'Mona Adel' },
              subject: { type: 'organization_member', id: 'm2', label: 'Layla Mansour' },
              before: { role: 'student' },
              after: { role: 'mentor' },
              reason: null,
              created_at: new Date().toISOString(),
            },
          ],
          { pagination: { current_page: 1, per_page: 20, total: 1, last_page: 1 } },
        ),
      ),
    )

    await page.goto('/app/audit-log')
    await expect(page.getByText('Mona Adel changed the role of Layla Mansour')).toBeVisible()
  })

  test('an invited person accepts the SMS link and lands in the app', async ({ page }) => {
    const token = 'b'.repeat(48)
    await page.route(`**/api/v1/invitation-links/${token}`, (route) =>
      route.fulfill(ok({ organization: { name: 'Bright Academy', slug: 'bright-academy' }, role: 'student', phone: '+20••••••0101', has_account: false, expires_at: '2099-01-01T00:00:00Z' })),
    )
    await page.route(`**/api/v1/invitation-links/${token}/accept`, (route) =>
      route.fulfill(ok({ token: 't|secret', token_type: 'Bearer', expires_at: '2099-01-01T00:00:00Z', session_id: 's1', user: { ...admin, name: 'Hany Fathy' } })),
    )
    await page.route('**/api/v1/auth/me', (route) => route.fulfill(ok({ ...admin, name: 'Hany Fathy' })))

    await page.goto(`/invite/${token}`)
    await expect(page.getByRole('heading', { name: 'Join Bright Academy' })).toBeVisible()
    await page.getByLabel('Full name').fill('Hany Fathy')
    await page.getByLabel('Password', { exact: true }).fill('secret-pass-1')
    await page.getByLabel('Confirm password').fill('secret-pass-1')
    await page.getByRole('button', { name: 'Accept invitation' }).click()

    await expect(page).toHaveURL(/\/app$/)
    await expect(page.getByRole('heading', { name: 'Welcome, Hany Fathy' })).toBeVisible()
  })
})
