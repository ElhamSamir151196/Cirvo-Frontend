import { expect, test } from '@playwright/test'

/** Public website (design "Web"). The only API call is the Contact form, mocked with page.route(). */

test.describe('Public website (e2e)', () => {
  test('a visitor walks from the home page to pricing and to sign up', async ({ page }) => {
    await page.goto('/')
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('The office your team walks into, and the attendance that proves it.')
    await expect(page.getByRole('img', { name: /isometric view of the Cirvo virtual office/ })).toBeVisible()

    await page.getByRole('navigation', { name: 'Main' }).getByRole('link', { name: 'Pricing' }).click()
    await expect(page).toHaveURL(/\/pricing$/)
    await expect(page).toHaveTitle('Pricing · Cirvo')

    await page.getByRole('radio', { name: 'Yearly · 2 months free' }).click()
    await expect(page.getByRole('article', { name: 'Academy' })).toContainText('$6.67')

    await page.getByRole('link', { name: 'Start 14-day trial · Academy' }).click()
    await expect(page).toHaveURL(/\/register$/)
  })

  test('the contact form sends a message', async ({ page }) => {
    let body: Record<string, unknown> = {}
    await page.route('**/api/v1/contact', async (route) => {
      body = route.request().postDataJSON()
      await route.fulfill({ status: 201, json: { success: true, message: 'Thanks! We got your message and will reply within one business day.', data: null } })
    })

    await page.goto('/contact')
    await page.getByLabel('Name').fill('Mona Adel')
    await page.getByLabel('Email').fill('mona@example.com')
    await page.getByLabel('Team size').selectOption('51-200')
    await page.getByLabel('Your message').fill('We would like a live demo for our mentors.')
    await page.getByRole('button', { name: 'Send message' }).click()

    await expect(page.getByRole('status')).toContainText('Message sent')
    expect(body).toMatchObject({ name: 'Mona Adel', email: 'mona@example.com', team_size: '51-200', website: '' })
  })

  test('switches to Arabic and dark mode, and remembers both', async ({ page }) => {
    await page.goto('/security')
    await page.getByRole('button', { name: 'Switch to Arabic' }).click()
    await expect(page.locator('html')).toHaveAttribute('dir', 'rtl')
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('بياناتك تبقى ملكك')

    await page.getByRole('button', { name: 'الوضع الداكن' }).click()
    await expect(page.locator('.site')).toHaveClass(/dark/)

    await page.reload()
    await expect(page.locator('html')).toHaveAttribute('dir', 'rtl')
    await expect(page.locator('.site')).toHaveClass(/dark/)
  })

  test('the phone menu opens the pages', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 800 })
    await page.goto('/')
    await page.getByRole('button', { name: 'Menu' }).click()
    await page.locator('#site-menu').getByRole('link', { name: 'Help' }).click()

    await expect(page.getByRole('heading', { level: 1 })).toHaveText('How can we help?')
    await expect(page.locator('#site-menu')).toBeHidden()
  })
})
