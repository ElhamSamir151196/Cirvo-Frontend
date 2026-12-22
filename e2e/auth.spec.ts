import { expect, test, type Page } from '@playwright/test'

/** API responses are mocked with page.route(), so these run without the Laravel backend. */

const user = {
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
      permissions: ['members.manage'],
      joined_at: null,
      organization: { id: 'o1', slug: 'bright-academy', name: 'Bright Academy', status: 'active', timezone: 'Africa/Cairo', locale: 'en' },
    },
  ],
}

const ok = (data: unknown, message: string | null = null) => ({ json: { success: true, message, data } })
const fail = (status: number, code: string, message: string) => ({ status, json: { success: false, code, message } })

async function signIn(page: Page) {
  await page.getByLabel('Phone number').fill('1001234567')
  await page.getByLabel('Password', { exact: true }).fill('password')
  await page.getByRole('button', { name: 'Sign in' }).click()
}

test.describe('Authentication (e2e)', () => {
  test('a guest opening the app lands on sign in, signs in, and signs out', async ({ page }) => {
    await page.route('**/api/v1/auth/login', (route) =>
      route.fulfill(ok({ token: 't|secret', token_type: 'Bearer', expires_at: '2099-01-01T00:00:00Z', session_id: 's1', user })),
    )
    await page.route('**/api/v1/auth/me', (route) => route.fulfill(ok(user)))
    await page.route('**/api/v1/auth/logout', (route) => route.fulfill(ok(null)))

    await page.goto('/app')
    await expect(page).toHaveURL(/\/login$/)
    await expect(page.getByRole('heading', { name: 'Sign in' })).toBeVisible()

    await signIn(page)

    await expect(page).toHaveURL(/\/app$/)
    await expect(page.getByRole('heading', { name: 'Welcome, Ali Hassan' })).toBeVisible()
    await expect(page.getByTestId('membership')).toContainText('Bright Academy')

    // Session survives a reload.
    await page.reload()
    await expect(page.getByRole('heading', { name: 'Welcome, Ali Hassan' })).toBeVisible()

    await page.getByRole('button', { name: 'Sign out' }).click()
    await expect(page).toHaveURL(/\/login$/)
  })

  test('a company admin waiting for approval sees the pending alert', async ({ page }) => {
    await page.route('**/api/v1/auth/login', (route) =>
      route.fulfill(fail(403, 'organization_pending', "Bright Academy is still waiting for admin approval. You can sign in as soon as it's approved.")),
    )

    await page.goto('/login')
    await signIn(page)

    await expect(page.getByRole('alert')).toContainText('Bright Academy is still waiting for admin approval')
    await expect(page).toHaveURL(/\/login$/)
  })

  test('register your company', async ({ page }) => {
    await page.route('**/api/v1/auth/register-company', (route) =>
      route.fulfill({
        status: 201,
        json: { success: true, message: 'Request sent.', data: { id: 'o1', slug: 'test-academy', name: 'Test Academy', status: 'pending' } },
      }),
    )

    await page.goto('/login')
    await page.getByRole('link', { name: 'Register your company' }).click()

    await page.getByLabel('Company name').fill('Test Academy')
    await page.getByLabel('Your full name').fill('Ali Hassan')
    await page.getByLabel('Phone number').fill('1112223334')
    await page.getByLabel('Password', { exact: true }).fill('secret-pass-1')
    await page.getByLabel('Confirm Password').fill('secret-pass-1')
    await page.getByLabel('Number of students').selectOption('21-50')
    await page.getByLabel('I agree to the Terms and Privacy policy').check()
    await page.getByRole('button', { name: 'Send request' }).click()

    await expect(page.getByRole('heading', { name: 'Request sent' })).toBeVisible()
  })

  test('reset a forgotten password with the SMS code', async ({ page }) => {
    await page.route('**/api/v1/auth/password/forgot', (route) => route.fulfill(ok({ resend_in: 60 })))
    await page.route('**/api/v1/auth/password/reset', (route) => route.fulfill(ok(null, 'Password reset.')))

    await page.goto('/login')
    await page.getByRole('link', { name: 'Forgot password?' }).click()
    // The sign-in page has a phone field too: wait for this page before filling it.
    await expect(page.getByRole('button', { name: 'Send code' })).toBeVisible()
    await page.getByLabel('Phone number').fill('1112223334')
    await page.getByRole('button', { name: 'Send code' }).click()

    await page.getByLabel('Verification code 1').fill('1')
    await expect(page.getByLabel('Verification code 2')).toBeFocused()
    await page.keyboard.type('234')
    await page.getByLabel('New password').fill('brand-new-pass')
    await page.getByRole('button', { name: 'Verify' }).click()

    await expect(page.getByRole('heading', { name: 'Password reset' })).toBeVisible()
    await page.getByRole('link', { name: 'Back to sign in' }).click()
    await expect(page).toHaveURL(/\/login$/)
  })

  test('the sign-in screen flips to Arabic (RTL)', async ({ page }) => {
    await page.goto('/login')
    await page.getByRole('button', { name: 'العربية' }).click()

    await expect(page.locator('html')).toHaveAttribute('dir', 'rtl')
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('تسجيل الدخول')
    // Phone numbers stay left-to-right inside an RTL page.
    await expect(page.getByLabel('رقم الهاتف')).toHaveCSS('direction', 'ltr')
  })
})
