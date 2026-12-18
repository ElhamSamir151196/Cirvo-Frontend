import { screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { http, HttpResponse } from 'msw'
import { Route, Routes } from 'react-router'
import { afterEach, describe, expect, it } from 'vitest'
import { env } from '@/config/env'
import { errorBody } from '@/test/fixtures/auth'
import { ok } from '@/test/fixtures/members'
import { renderWithProviders } from '@/test/render'
import { server } from '@/test/server'
import { GuestEntryPage } from './GuestEntryPage'
import { PasswordlessSignInPage } from './PasswordlessSignInPage'
import { useAuthStore } from '@/features/auth/store/authStore'
import { tokenFixture } from '@/test/fixtures/auth'

const TOKEN = 'G'.repeat(40)
const destination = {
  organization: { id: 'o', name: 'Masar HQ', slug: 'masar-hq' },
  workspace: { id: 'w', name: 'Masar HQ', slug: 'masar-hq' },
  room: { id: 'r', name: 'Guest booth', slug: 'guest-booth' },
}
const permissions = { microphone: true, camera: true, screen_share: false, chat: true }
const guest = (status: string) => ({ id: 'g1', display_name: 'Nadia Visitor', status, expires_at: '2026-12-19T20:00:00+00:00', created_at: '2026-12-19T12:00:00+00:00' })

const renderPage = () =>
  renderWithProviders(
    <Routes>
      <Route path="/g/:token" element={<GuestEntryPage />} />
      <Route path="/p/:token" element={<PasswordlessSignInPage />} />
      <Route path="/app" element={<p>Dashboard</p>} />
    </Routes>,
    { route: `/g/${TOKEN}` },
  )

describe('GuestEntryPage', () => {
  afterEach(() => window.sessionStorage.clear())

  it('lets a guest join with a name and waits for the host', async () => {
    let status = 'pending'
    server.use(
      http.get(`${env.apiUrl}/guest-links/${TOKEN}`, () => HttpResponse.json(ok({ ...destination, permissions, requires_approval: true, expires_at: null, spots_left: 13 }))),
      http.post(`${env.apiUrl}/guest-links/${TOKEN}/join`, () => HttpResponse.json(ok({ ...destination, guest: guest('pending'), token: 'secret-guest-token', permissions }), { status: 201 })),
      http.get(`${env.apiUrl}/guest-session`, ({ request }) =>
        request.headers.get('X-Guest-Token') === 'secret-guest-token'
          ? HttpResponse.json(ok({ ...destination, guest: guest(status), permissions }))
          : HttpResponse.json(errorBody('link_unavailable', 'Unavailable'), { status: 410 }),
      ),
    )
    renderPage()

    expect(await screen.findByText('Join Masar HQ as a guest')).toBeInTheDocument()
    expect(screen.getByText('13 spots left')).toBeInTheDocument()
    await userEvent.type(screen.getByLabelText('Your name'), 'Nadia Visitor')
    await userEvent.click(screen.getByRole('button', { name: 'Join' }))

    expect(await screen.findByText('Waiting for the host')).toBeInTheDocument()
    expect(window.sessionStorage.getItem(`cirvo.guest.${TOKEN}`)).toBe('secret-guest-token')

    status = 'approved'
    expect(await screen.findByText("You're in, Nadia Visitor", {}, { timeout: 5000 })).toBeInTheDocument()
  })

  it('explains a revoked or expired link', async () => {
    server.use(http.get(`${env.apiUrl}/guest-links/${TOKEN}`, () => HttpResponse.json(errorBody('link_unavailable', 'This link was revoked, has expired or was already used.'), { status: 410 })))
    renderPage()

    expect(await screen.findByText("This link doesn't work")).toBeInTheDocument()
    expect(screen.getByText('This link was revoked, has expired or was already used.')).toBeInTheDocument()
  })
})

describe('PasswordlessSignInPage', () => {
  it('signs in only after a click (link previews must not use the link)', async () => {
    let calls = 0
    server.use(
      http.post(`${env.apiUrl}/passwordless-links/${TOKEN}/consume`, () => {
        calls += 1
        return HttpResponse.json(ok(tokenFixture(), { destination }))
      }),
    )
    renderWithProviders(
      <Routes>
        <Route path="/p/:token" element={<PasswordlessSignInPage />} />
        <Route path="/app" element={<p>Dashboard</p>} />
      </Routes>,
      { route: `/p/${TOKEN}` },
    )

    expect(await screen.findByText('One-time sign-in')).toBeInTheDocument()
    expect(calls).toBe(0)
    await userEvent.click(screen.getByRole('button', { name: 'Sign in' }))

    expect(await screen.findByText('Dashboard')).toBeInTheDocument()
    expect(calls).toBe(1)
    expect(useAuthStore.getState().token).toBeTruthy()
  })
})
