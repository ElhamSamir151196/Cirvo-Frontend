import { http, HttpResponse } from 'msw'
import { describe, expect, it } from 'vitest'
import { env } from '@/config/env'
import { apiClient } from '@/lib/api/client'
import { tokenFixture } from '@/test/fixtures/auth'
import { server } from '@/test/server'
import { AUTH_STORAGE_KEY, isSessionValid, useAuthStore } from './authStore'

describe('authStore', () => {
  it('persists the session so a reload keeps the user signed in', () => {
    useAuthStore.getState().signIn(tokenFixture())

    const saved = JSON.parse(localStorage.getItem(AUTH_STORAGE_KEY) ?? '{}') as { state: { token: string } }
    expect(saved.state.token).toBe(tokenFixture().token)
  })

  it('treats an expired token as signed out', () => {
    expect(isSessionValid({ token: 'x', expiresAt: '2000-01-01T00:00:00Z' })).toBe(false)
    expect(isSessionValid({ token: 'x', expiresAt: null })).toBe(true)
    expect(isSessionValid({ token: null, expiresAt: null })).toBe(false)
  })

  it('sends the bearer token on API calls', async () => {
    let authorization: string | null = null
    server.use(
      http.get(`${env.apiUrl}/auth/me`, ({ request }) => {
        authorization = request.headers.get('Authorization')
        return HttpResponse.json({ success: true, message: null, data: tokenFixture().user })
      }),
    )
    useAuthStore.getState().signIn(tokenFixture())

    await apiClient.get('/auth/me')

    expect(authorization).toBe(`Bearer ${tokenFixture().token}`)
  })

  it('signs out when the API answers 401 (token revoked from another device)', async () => {
    server.use(
      http.get(`${env.apiUrl}/auth/me`, () =>
        HttpResponse.json({ success: false, message: 'You need to sign in to continue.', code: 'unauthenticated' }, { status: 401 }),
      ),
    )
    useAuthStore.getState().signIn(tokenFixture())

    await expect(apiClient.get('/auth/me')).rejects.toMatchObject({ status: 401, code: 'unauthenticated' })
    expect(useAuthStore.getState().token).toBeNull()
  })
})
