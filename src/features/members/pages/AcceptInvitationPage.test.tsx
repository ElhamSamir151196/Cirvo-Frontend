import { screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { http, HttpResponse } from 'msw'
import { Route, Routes } from 'react-router'
import { describe, expect, it } from 'vitest'
import { env } from '@/config/env'
import { useAuthStore } from '@/features/auth/store/authStore'
import { useOrganizationStore } from '@/features/organization/store/organizationStore'
import { errorBody, tokenFixture } from '@/test/fixtures/auth'
import { ok } from '@/test/fixtures/members'
import { renderWithProviders } from '@/test/render'
import { server } from '@/test/server'
import { AcceptInvitationPage } from './AcceptInvitationPage'

const TOKEN = 'a'.repeat(48)
const preview = (hasAccount: boolean) => ({
  organization: { name: 'Masar Bootcamp', slug: 'masar-bootcamp' },
  role: 'mentor',
  phone: '+20••••••0101',
  has_account: hasAccount,
  expires_at: '2026-12-26T09:00:00+00:00',
})

function renderPage() {
  return renderWithProviders(
    <Routes>
      <Route path="/invite/:token" element={<AcceptInvitationPage />} />
      <Route path="/app" element={<p>App home</p>} />
    </Routes>,
    { route: `/invite/${TOKEN}` },
  )
}

describe('AcceptInvitationPage', () => {
  it('creates the account, signs in and selects the organization', async () => {
    let body: Record<string, unknown> = {}
    server.use(
      http.get(`${env.apiUrl}/invitation-links/${TOKEN}`, () => HttpResponse.json(ok(preview(false)))),
      http.post(`${env.apiUrl}/invitation-links/${TOKEN}/accept`, async ({ request }) => {
        body = (await request.json()) as Record<string, unknown>
        return HttpResponse.json(ok(tokenFixture(), undefined, 'Welcome to Masar Bootcamp!'))
      }),
    )
    renderPage()

    expect(await screen.findByRole('heading', { name: 'Join Masar Bootcamp' })).toBeInTheDocument()
    expect(screen.getByText(/invited as Mentor/)).toBeInTheDocument()
    await userEvent.type(screen.getByLabelText('Full name'), 'Hany Fathy')
    await userEvent.type(screen.getByLabelText('Password'), 'secret-pass-1')
    await userEvent.type(screen.getByLabelText('Confirm password'), 'secret-pass-1')
    await userEvent.click(screen.getByRole('button', { name: 'Accept invitation' }))

    expect(await screen.findByText('App home')).toBeInTheDocument()
    expect(body).toMatchObject({ name: 'Hany Fathy', password: 'secret-pass-1', password_confirmation: 'secret-pass-1' })
    expect(useAuthStore.getState().token).toBe(tokenFixture().token)
    expect(useOrganizationStore.getState().slug).toBe('masar-bootcamp')
  })

  it('asks only for the password when the phone already has an account', async () => {
    let body: Record<string, unknown> = {}
    server.use(
      http.get(`${env.apiUrl}/invitation-links/${TOKEN}`, () => HttpResponse.json(ok(preview(true)))),
      http.post(`${env.apiUrl}/invitation-links/${TOKEN}/accept`, async ({ request }) => {
        body = (await request.json()) as Record<string, unknown>
        return HttpResponse.json(errorBody('invalid_credentials', 'The phone number or password is incorrect.'), { status: 422 })
      }),
    )
    renderPage()

    await screen.findByText(/already has a Cirvo account/)
    expect(screen.queryByLabelText('Full name')).not.toBeInTheDocument()
    await userEvent.type(screen.getByLabelText('Password'), 'wrong')
    await userEvent.click(screen.getByRole('button', { name: 'Accept invitation' }))

    expect(await screen.findByText('The phone number or password is incorrect.')).toBeInTheDocument()
    expect(Object.keys(body).sort()).toEqual(['device_name', 'password'])
  })

  it('explains when the link is no longer valid', async () => {
    server.use(
      http.get(`${env.apiUrl}/invitation-links/${TOKEN}`, () =>
        HttpResponse.json(errorBody('invitation_invalid', 'This invitation link is invalid or has expired.'), { status: 410 }),
      ),
    )
    renderPage()

    expect(await screen.findByText('Invitation unavailable')).toBeInTheDocument()
    expect(screen.getByText('This invitation link is invalid or has expired.')).toBeInTheDocument()
  })
})
