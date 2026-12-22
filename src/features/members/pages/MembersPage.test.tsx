import { screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { http, HttpResponse } from 'msw'
import { beforeEach, describe, expect, it } from 'vitest'
import { env } from '@/config/env'
import { useAuthStore } from '@/features/auth/store/authStore'
import { errorBody } from '@/test/fixtures/auth'
import { adminSession, countsFixture, invitationFixture, memberFixture, ok } from '@/test/fixtures/members'
import { renderWithProviders } from '@/test/render'
import { server } from '@/test/server'
import { MembersPage } from './MembersPage'

const you = memberFixture({
  id: 'm-you',
  user: { id: 'u-you', name: 'Ali Hassan', phone: '+201001234567', last_login_at: null },
  role: 'admin',
  team: null,
  is_you: true,
  is_owner: true,
})
const layla = memberFixture()

function mockApi() {
  const requests: { method: string; url: URL; body: unknown; organization: string | null }[] = []
  const record = async (request: Request) => {
    requests.push({
      method: request.method,
      url: new URL(request.url),
      body: request.method === 'GET' ? null : await request.clone().json().catch(() => null),
      organization: request.headers.get('X-Organization'),
    })
  }

  server.use(
    http.get(`${env.apiUrl}/members`, async ({ request }) => {
      await record(request)
      return HttpResponse.json(ok([you, layla], { counts: countsFixture(), pagination: { current_page: 1, per_page: 25, total: 2, last_page: 1 } }))
    }),
    http.get(`${env.apiUrl}/teams`, () => HttpResponse.json(ok([{ id: 't1', name: 'Frontend', slug: 'frontend', members_count: 1 }]))),
    http.get(`${env.apiUrl}/invitations`, () => HttpResponse.json(ok([invitationFixture()]))),
    http.patch(`${env.apiUrl}/members/:id`, async ({ request }) => {
      await record(request)
      return HttpResponse.json(ok({ ...layla, role: 'mentor' }, undefined, 'Member updated.'))
    }),
    http.delete(`${env.apiUrl}/members/:id/sessions`, async ({ request }) => {
      await record(request)
      return HttpResponse.json(ok({ revoked: 2 }))
    }),
  )
  return requests
}

describe('MembersPage', () => {
  beforeEach(() => useAuthStore.getState().signIn(adminSession()))

  it('lists members with counters, sending the organization header', async () => {
    const requests = mockApi()
    renderWithProviders(<MembersPage />)

    expect(await screen.findByText('Layla Mansour')).toBeInTheDocument()
    expect(screen.getByText('2 members across 1 teams')).toBeInTheDocument()
    expect(screen.getAllByTestId('member-row')).toHaveLength(2)
    expect(requests[0]?.organization).toBe('bright-academy')
  })

  it('locks your own row and the owner (no role change, no actions)', async () => {
    mockApi()
    renderWithProviders(<MembersPage />)

    expect(await screen.findByLabelText('Role of Ali Hassan')).toBeDisabled()
    expect(screen.getByLabelText('Role of Layla Mansour')).toBeEnabled()
    const ownRow = screen.getAllByTestId('member-row')[0]!
    expect(within(ownRow).queryByRole('button', { name: 'Revoke sessions' })).not.toBeInTheDocument()
  })

  it('changes a role inline', async () => {
    const requests = mockApi()
    renderWithProviders(<MembersPage />)

    await userEvent.selectOptions(await screen.findByLabelText('Role of Layla Mansour'), 'mentor')

    await waitFor(() => expect(requests.find((r) => r.method === 'PATCH')?.body).toEqual({ role: 'mentor' }))
  })

  it('filters by tab and search', async () => {
    const requests = mockApi()
    renderWithProviders(<MembersPage />)
    await screen.findByText('Layla Mansour')

    await userEvent.click(screen.getByRole('tab', { name: /Students/ }))
    await userEvent.type(screen.getByLabelText('Search by name or phone'), 'lay')

    await waitFor(() => {
      const last = requests.filter((r) => r.method === 'GET').at(-1)!
      expect(last.url.searchParams.get('filter[role]')).toBe('student')
      expect(last.url.searchParams.get('filter[search]')).toBe('lay')
    })
  })

  it('asks for confirmation before revoking sessions and sends the reason', async () => {
    const requests = mockApi()
    renderWithProviders(<MembersPage />)
    const row = (await screen.findAllByTestId('member-row'))[1]!

    await userEvent.click(within(row).getByRole('button', { name: 'Revoke sessions' }))
    expect(screen.getByText('Sign Layla Mansour out everywhere?')).toBeInTheDocument()
    await userEvent.type(screen.getByLabelText(/Reason/), 'Lost phone')
    await userEvent.click(screen.getByRole('button', { name: 'Confirm' }))

    await waitFor(() => expect(requests.find((r) => r.method === 'DELETE')?.body).toEqual({ reason: 'Lost phone' }))
  })

  it('invites numbers (one per line) and shows the skipped ones', async () => {
    mockApi()
    const user = userEvent.setup()
    let body: Record<string, unknown> = {}
    server.use(
      http.post(`${env.apiUrl}/invitations`, async ({ request }) => {
        body = (await request.json()) as Record<string, unknown>
        return HttpResponse.json(
          ok(
            { invited: [invitationFixture()], skipped: [{ phone: '+201031933191', reason: 'already_member', message: 'Already a member' }] },
            undefined,
            '1 invitation sent.',
          ),
          { status: 201 },
        )
      }),
    )
    renderWithProviders(<MembersPage />)

    await user.click(await screen.findByRole('button', { name: 'Invite member' }))
    await user.type(screen.getByLabelText('Phone numbers, one per line'), '010 5555 0101{enter}{enter}01031933191')
    await userEvent.selectOptions(screen.getByLabelText('Role'), 'mentor')
    await user.click(screen.getByRole('button', { name: 'Send invitation' }))

    expect(await screen.findByText('1 invitation sent.')).toBeInTheDocument()
    const link = screen.getByTestId('invite-link')
    expect(within(link).getByLabelText('Invitation link for +201055550101')).toHaveValue('https://cirvo.test/invite/token-1')
    await user.click(within(link).getByRole('button', { name: 'Copy' }))
    expect(await within(link).findByRole('button', { name: 'Copied' })).toBeInTheDocument()
    expect(screen.getByText(/Already a member/)).toBeInTheDocument()
    expect(body).toEqual({ phones: ['010 5555 0101', '01031933191'], role: 'mentor', team_id: null, country_code: 'EG' })
    // Only the skipped number stays in the box.
    expect(screen.getByLabelText('Phone numbers, one per line')).toHaveValue('+201031933191')
  })

  it('shows which line has an invalid number', async () => {
    mockApi()
    server.use(
      http.post(`${env.apiUrl}/invitations`, () =>
        HttpResponse.json(errorBody('validation_error', 'The given data is invalid.', { 'phones.1': ['The phone number field must be a valid number.'] }), { status: 422 }),
      ),
    )
    renderWithProviders(<MembersPage />)

    await userEvent.click(await screen.findByRole('button', { name: 'Invite member' }))
    await userEvent.type(screen.getByLabelText('Phone numbers, one per line'), '01055550101{enter}12')
    await userEvent.click(screen.getByRole('button', { name: 'Send invitation' }))

    expect(await screen.findByText('Line 2: The phone number field must be a valid number.')).toBeInTheDocument()
  })

  it('shows pending invitations with resend', async () => {
    mockApi()
    let resent = false
    server.use(
      http.post(`${env.apiUrl}/invitations/:id/resend`, () => {
        resent = true
        return HttpResponse.json(ok(invitationFixture({ send_count: 2 })))
      }),
    )
    renderWithProviders(<MembersPage />)

    await userEvent.click(await screen.findByRole('tab', { name: /Pending invites/ }))
    const row = await screen.findByTestId('invitation-row')
    expect(within(row).getByText('+201055550101')).toBeInTheDocument()
    await userEvent.click(within(row).getByRole('button', { name: 'Resend' }))

    await waitFor(() => expect(resent).toBe(true))
  })

  it('copies the link of a pending invitation; an old one has to be resent first', async () => {
    mockApi()
    server.use(http.get(`${env.apiUrl}/invitations`, () => HttpResponse.json(ok([invitationFixture(), invitationFixture({ id: 'old', link: null })]))))
    const user = userEvent.setup()
    renderWithProviders(<MembersPage />)

    await user.click(await screen.findByRole('tab', { name: /Pending invites/ }))
    const [row, old] = await screen.findAllByTestId('invitation-row')
    await user.click(within(row!).getByRole('button', { name: 'Copy link' }))

    expect(await within(row!).findByRole('button', { name: 'Copied' })).toBeInTheDocument()
    expect(await navigator.clipboard.readText()).toBe('https://cirvo.test/invite/token-1')
    expect(within(old!).getByRole('button', { name: 'Copy link' })).toBeDisabled()
    expect(within(old!).getByTitle(/Press Resend/)).toBeInTheDocument()
  })

  it('hides management for a member without members.manage', async () => {
    useAuthStore.getState().signIn(adminSession(['members.view']))
    mockApi()
    renderWithProviders(<MembersPage />)

    await screen.findByText('Layla Mansour')
    expect(screen.queryByRole('button', { name: 'Invite member' })).not.toBeInTheDocument()
    expect(screen.queryByRole('tab', { name: /Pending invites/ })).not.toBeInTheDocument()
    expect(screen.getByLabelText('Role of Layla Mansour')).toBeDisabled()
  })
})
