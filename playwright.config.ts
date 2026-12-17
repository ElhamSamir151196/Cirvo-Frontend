import { defineConfig, devices } from '@playwright/test'

/**
 * End-to-end tests. They run against the Vite dev server;
 * API calls are mocked per test with page.route() so e2e runs do not need the backend.
 * Full-stack journeys (real backend) are added in later phases under e2e/full-stack.
 */
export default defineConfig({
  testDir: './e2e',
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 2 : 0,
  reporter: process.env.CI ? 'github' : 'list',
  use: {
    baseURL: 'http://localhost:5173',
    trace: 'on-first-retry',
  },
  projects: [{ name: 'chromium', use: { ...devices['Desktop Chrome'] } }],
  webServer: {
    command: 'npm run dev',
    url: 'http://localhost:5173',
    reuseExistingServer: !process.env.CI,
  },
})
