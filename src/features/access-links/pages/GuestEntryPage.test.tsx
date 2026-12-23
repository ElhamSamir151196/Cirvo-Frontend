import { screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { http, HttpResponse } from 'msw'
import { Route, Routes, useLocation } from 'react-router'
import { afterEach, describe, expect, it, vi } from 'vitest'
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

const Office = () => <p>{useLocation().search}</p>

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
  afterEach(() => {
    window.sessionStorage.clear()
    Reflect.deleteProperty(window.navigator, 'mediaDevices')
  })

  it('offers people of the company to enter with their account', async () => {
    const { user } = tokenFixture()
    const [membership] = user.memberships
    const mine = { ...destination, organization: membership!.organization }
    server.use(http.get(`${env.apiUrl}/guest-links/${TOKEN}`, () => HttpResponse.json(ok({ ...mine, permissions, requires_approval: false, expires_at: null, spots_left: null }))))
    useAuthStore.getState().signIn(tokenFixture({ user: { ...user, memberships: [{ ...membership!, permissions: ['office.enter'] }] } }))
    renderWithProviders(
      <Routes>
        <Route path="/g/:token" element={<GuestEntryPage />} />
        <Route path="/app/office" element={<Office />} />
      </Routes>,
      { route: `/g/${TOKEN}` },
    )

    await userEvent.click(await screen.findByRole('button', { name: `Enter as ${user.name}` }))
    expect(screen.getByText('?workspace=masar-hq&room=guest-booth')).toBeInTheDocument()
  })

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
    // Microphone and camera can be checked while waiting; both start off.
    expect(screen.getByRole('switch', { name: 'Microphone' })).not.toBeChecked()
    expect(screen.queryByRole('button', { name: 'Enter the room' })).not.toBeInTheDocument()

    expect(await screen.findByText("You're in, Nadia Visitor", {}, { timeout: 5000 })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Enter the room' })).toBeEnabled()
  })

  it('keeps devices the link does not allow off, and explains a blocked microphone', async () => {
    window.sessionStorage.setItem(`cirvo.guest.${TOKEN}`, 'secret-guest-token')
    window.sessionStorage.setItem('cirvo.media', JSON.stringify({ microphone: false, camera: true }))
    const getUserMedia = vi.fn().mockRejectedValue(Object.assign(new Error('blocked'), { name: 'NotAllowedError' }))
    Object.defineProperty(window.navigator, 'mediaDevices', { configurable: true, value: { getUserMedia } })
    server.use(http.get(`${env.apiUrl}/guest-session`, () => HttpResponse.json(ok({ ...destination, guest: guest('approved'), permissions: { ...permissions, camera: false } }))))
    renderPage()

    const camera = await screen.findByRole('switch', { name: 'Camera' })
    expect(camera).toBeDisabled()
    expect(camera).not.toBeChecked()
    expect(screen.getByText('Not allowed by the host')).toBeInTheDocument()
    expect(getUserMedia).not.toHaveBeenCalled()

    await userEvent.click(screen.getByRole('switch', { name: 'Microphone' }))
    expect(await screen.findByText(/browser blocked your microphone or camera/)).toBeInTheDocument()
    expect(screen.getByRole('switch', { name: 'Microphone' })).not.toBeChecked()
    expect(JSON.parse(window.sessionStorage.getItem('cirvo.media')!)).toEqual({ microphone: false, camera: false })
  })

  it('explains a revoked or expired link', async () => {
    server.use(http.get(`${env.apiUrl}/guest-links/${TOKEN}`, () => HttpResponse.json(errorBody('link_unavailable', 'This link was revoked, has expired or was already used.'), { status: 410 })))
    renderPage()

    expect(await screen.findByText("This link doesn't work")).toBeInTheDocument()
    expect(screen.getByText('This link was revoked, has expired or was already used.')).toBeInTheDocument()
  })
})

const Place = () => <p>{useLocation().search}</p>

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
        <Route path="/app/office" element={<Place />} />
      </Routes>,
      { route: `/p/${TOKEN}` },
    )

    expect(await screen.findByText('One-time sign-in')).toBeInTheDocument()
    expect(calls).toBe(0)
    await userEvent.click(screen.getByRole('button', { name: 'Sign in' }))

    expect(await screen.findByText(/^\?workspace=[\w-]+&room=[\w-]+$/)).toBeInTheDocument()
    expect(calls).toBe(1)
    expect(useAuthStore.getState().token).toBeTruthy()
  })
})
