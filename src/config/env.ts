/**
 * Typed access to Vite environment variables.
 * Every variable must start with VITE_ to be exposed to the browser.
 */
export const env = {
  apiUrl: import.meta.env.VITE_API_URL ?? 'http://localhost:8000/api/v1',
  appName: import.meta.env.VITE_APP_NAME ?? 'Cirvo',
} as const
