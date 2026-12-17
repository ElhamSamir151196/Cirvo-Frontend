import { setupServer } from 'msw/node'

/** Mock Service Worker: intercepts API calls in component tests. Add handlers per test with server.use(). */
export const server = setupServer()
