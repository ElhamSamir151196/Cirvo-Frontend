import { screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { http, HttpResponse } from 'msw'
import { beforeEach, describe, expect, it } from 'vitest'
import { env } from '@/config/env'
import { useAuthStore } from '@/features/auth/store/authStore'
import { adminSession, countsFixture, invitationFixture, ok } from '@/test/fixtures/members'
import { OFFICE_ADMIN_PERMISSIONS, accessLinkFixture, roomFixture, workspaceFixture } from '@/test/fixtures/rooms'
import { renderWithProviders } from '@/test/render'
import { server } from '@/test/server'
import { AccessLinksPage } from './AccessLinksPage'

const guestLink = accessLinkFixture({
  id: 'l-guest',
  type: 'guest',
  name: 'Open day',
  url: 'http://localhost:5173/g/AbCd1234…',
  url_is_partial: true,
  room: { id: 'r-booth', name: 'Guest booth', slug: 'guest-booth' },
  expires_at: '2027-01-08T23:59:59+00:00',
  max_uses: 20,
  uses_count: 7,
  requires_approval: true,
  pending_guests_count: 2,
})
const usedLink = accessLinkFixture({ id: 'l-used', type: 'passwordless', status: 'used', url: 'http://localhost:5173/p/x91AbCdE…', url_is_partial: true, max_uses: 1, uses_count: 1 })

function mockApi() {
  const requests: { method: string; path: string; body: unknown }[] = []
  server.use(
    http.get(`${env.apiUrl}/access-links`, () =>
      HttpResponse.json(ok([accessLinkFixture(), guestLink, usedLink], { stats: { active: 2, guests_this_month: 27, revoked: 4 } })),
    ),
    http.get(`${env.apiUrl}/invitations`, () => HttpResponse.json(ok([invitationFixture({ team: { id: 't', name: 'Backend team', slug: 'backend' } })]))),
    http.get(`${env.apiUrl}/workspaces`, () => HttpResponse.json(ok([workspaceFixture()]))),
    http.get(`${env.apiUrl}/workspaces/masar-hq/rooms`, () =>
      HttpResponse.json(ok([roomFixture(), roomFixture({ id: 'r-booth', name: 'Guest booth', slug: 'guest-booth', allow_guests: true })])),
    ),
    http.get(`${env.apiUrl}/members`, () => HttpResponse.json(ok([], { counts: countsFixture() }))),
    http.post(`${env.apiUrl}/access-links`, async ({ request }) => {
      requests.push({ method: 'POST', path: 'access-links', body: await request.json() })
      return HttpResponse.json(ok({ link: guestLink, url: 'http://localhost:5173/g/AbCd1234TOKENTOKENTOKENTOKENTOKENTOKEN' }), { status: 201 })
    }),
    http.delete(`${env.apiUrl}/access-links/:id`, ({ params }) => {
      requests.push({ method: 'DELETE', path: String(params.id), body: null })
      return HttpResponse.json(ok({ ...guestLink, status: 'revoked' }))
    }),
  )
  return requests
}

describe('AccessLinksPage', () => {
  beforeEach(() => useAuthStore.getState().signIn(adminSession(OFFICE_ADMIN_PERMISSIONS)))

  it('shows the stat cards and every link, including SMS member invites', async () => {
    mockApi()
    renderWithProviders(<AccessLinksPage />)

    expect(await screen.findByText('localhost:5173/w/abcdefgh1234')).toBeInTheDocument()
    // 2 active links + 1 pending member invite
    expect(within(screen.getByText('Active links').parentElement!).getByText('3')).toBeInTheDocument()
    expect(screen.getByText('27')).toBeInTheDocument()
    expect(screen.getByText('7 / 20')).toBeInTheDocument()
    expect(screen.getByText('2 waiting')).toBeInTheDocument()
    expect(await screen.findByText('Member invite')).toBeInTheDocument()
    expect(screen.getByText('Backend team')).toBeInTheDocument()
    expect(screen.getByText('Used')).toBeInTheDocument()
    // Revoke only on active rows: private, guest and the pending invite.
    expect(screen.getAllByRole('button', { name: 'Revoke' })).toHaveLength(3)
  })

  it('creates a guest link and shows its full URL once', async () => {
    const requests = mockApi()
    renderWithProviders(<AccessLinksPage />)

    await userEvent.click(await screen.findByRole('button', { name: 'Create link' }))
    // Opens on a guest link, with its settings in view.
    expect(screen.getByLabelText('Link type')).toHaveValue('guest')
    expect(screen.getByLabelText('Expires on')).not.toHaveValue('')
    for (const name of ['Host approval', 'Microphone', 'Camera', 'Screen share', 'Chat']) expect(screen.getByRole('switch', { name })).toBeChecked()
    await userEvent.click(screen.getByRole('button', { name: 'More guests' }))
    expect(screen.getByLabelText('Participant limit')).toHaveValue(21)
    await userEvent.click(screen.getByRole('button', { name: 'Fewer guests' }))
    await userEvent.selectOptions(await screen.findByLabelText('Room'), 'r-booth')
    await userEvent.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'Create link' }))

    expect(await screen.findByText('Link ready')).toBeInTheDocument()
    expect(screen.getByLabelText('Link')).toHaveValue('http://localhost:5173/g/AbCd1234TOKENTOKENTOKENTOKENTOKENTOKEN')
    expect(screen.getByText(/won't be shown in full again/)).toBeInTheDocument()
    expect(requests[0]?.body).toMatchObject({ type: 'guest', room_id: 'r-booth', max_uses: 20, requires_approval: true })
  })

  it('revokes a link', async () => {
    const requests = mockApi()
    renderWithProviders(<AccessLinksPage />)

    const row = (await screen.findByText('localhost:5173/g/AbCd1234…')).closest('tr')!
    await userEvent.click(within(row).getByRole('button', { name: 'Revoke' }))
    await waitFor(() => expect(requests).toContainEqual({ method: 'DELETE', path: 'l-guest', body: null }))
  })
})
