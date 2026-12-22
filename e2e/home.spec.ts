import { expect, test } from '@playwright/test'

test.describe('System status page (e2e)', () => {
  test.beforeEach(async ({ page }) => {
    await page.route('**/api/v1/health', (route) =>
      route.fulfill({
        json: {
          success: true,
          message: null,
          data: { status: 'ok', app: 'Cirvo', version: '1.0.0', locale: 'en', time: '2026-12-18T00:00:00Z' },
        },
      }),
    )
  })

  test('shows the API connection status', async ({ page }) => {
    await page.goto('/status')
    await expect(page.getByTestId('api-status')).toHaveText('Connected')
  })

  test('switches to Arabic and flips the layout to RTL', async ({ page }) => {
    await page.goto('/status')
    await page.getByRole('button', { name: 'العربية' }).click()

    await expect(page.locator('html')).toHaveAttribute('dir', 'rtl')
    await expect(page.locator('html')).toHaveAttribute('lang', 'ar')
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('سيرفو')
  })
})
