import { screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { http, HttpResponse } from 'msw'
import { beforeEach, describe, expect, it } from 'vitest'
import { routes } from '@/app/router'
import { env } from '@/config/env'
import { useAuthStore } from '@/features/auth/store/authStore'
import { errorBody, tokenFixture, userFixture } from '@/test/fixtures/auth'
import { ok } from '@/test/fixtures/members'
import { renderRoutes } from '@/test/render'
import { server } from '@/test/server'

const api = `${env.apiUrl}/platform`
const at = '2026-12-20T10:00:00+00:00'
const superAdmin = userFixture({ id: 'ops', name: 'Ops', is_super_admin: true, memberships: [] })
const onePage = { pagination: { current_page: 1, per_page: 15, total: 1, last_page: 1 } }

const company = (over = {}) => ({
  id: 'o1',
  slug: 'mentorship-hq',
  name: 'Mentorship HQ',
  status: 'pending',
  expected_students: '21-50',
  timezone: 'Africa/Cairo',
  locale: 'en',
  owner: { id: 'u1', name: 'Mona Adel', phone: '+201000000101' },
  rejection_reason: null,
  suspension_reason: null,
  approved_at: null,
  rejected_at: null,
  suspended_at: null,
  created_at: at,
  ...over,
})
const account = (over = {}) => ({
  id: 'u1',
  name: 'Mona Adel',
  phone: '+201000000101',
  status: 'active',
  is_super_admin: false,
  locale: 'en',
  suspension_reason: null,
  suspended_at: null,
  last_login_at: at,
  created_at: at,
  ...over,
})
const stats = { members: { total: 3, active: 2, suspended: 1 }, workspaces: 1, rooms: 4, last_activity_at: at }

const visit = (url: string) => renderRoutes(routes, url)

describe('platform admin pages', () => {
  beforeEach(() => {
    useAuthStore.getState().signIn(tokenFixture({ user: superAdmin }))
    server.use(http.get(`${env.apiUrl}/auth/me`, () => HttpResponse.json(ok(superAdmin))))
  })

  it('opens the platform overview after sign-in, with numbers, waiting companies and activity', async () => {
    server.use(
      http.get(`${api}/overview`, () =>
        HttpResponse.json(
          ok({
            organizations: { total: 9, pending: 1, active: 7, rejected: 0, suspended: 1 },
            users: { total: 42, active: 41, suspended: 1, new_last_7_days: 5 },
            contact_messages: { new: 6 },
          }),
        ),
      ),
      http.get(`${api}/organizations`, () => HttpResponse.json(ok([company()], onePage))),
      http.get(`${api}/audit-logs`, () =>
        HttpResponse.json(
          ok([{ id: 'a1', action: 'organization.suspended', actor: { id: 'ops', name: 'Ops' }, organization: { id: 'o2', slug: 'late-co', name: 'Late Co' }, target_user: null, subject_label: 'Late Co', reason: 'Unpaid', ip_address: null, created_at: at }], onePage),
        ),
      ),
    )
    visit('/app')

    expect(await screen.findByRole('heading', { name: 'Platform overview' })).toBeInTheDocument()
    expect(await screen.findByText('42')).toBeInTheDocument()
    expect(await screen.findByRole('link', { name: 'Mentorship HQ' })).toHaveAttribute('href', '/platform/organizations/mentorship-hq')
    expect(await screen.findByText('Ops suspended the company Late Co')).toBeInTheDocument()

    const nav = screen.getByRole('navigation', { name: 'Main navigation' })
    expect(within(nav).getByRole('link', { name: 'Accounts' })).toHaveAttribute('href', '/platform/users')
    expect(within(nav).queryByRole('link', { name: 'Overview' })).not.toBeInTheDocument()
  })

  it('filters companies by status and search, and pages through them', async () => {
    const urls: URL[] = []
    server.use(
      http.get(`${api}/organizations`, ({ request }) => {
        urls.push(new URL(request.url))
        const page = Number(urls.at(-1)!.searchParams.get('page'))
        return HttpResponse.json(ok([company({ members_count: 12 })], { pagination: { current_page: page, per_page: 15, total: 20, last_page: 2 } }))
      }),
    )
    visit('/platform/organizations?status=pending')

    expect(await screen.findByText('12')).toBeInTheDocument()
    expect(urls[0]!.searchParams.get('filter[status]')).toBe('pending')
    expect(screen.getByRole('button', { name: 'Pending' })).toHaveAttribute('aria-pressed', 'true')

    await userEvent.click(screen.getByRole('button', { name: 'Next' }))
    await waitFor(() => expect(urls.at(-1)!.searchParams.get('page')).toBe('2'))

    await userEvent.type(screen.getByRole('searchbox'), 'mentor')
    await waitFor(() => expect(urls.at(-1)!.searchParams.get('filter[search]')).toBe('mentor'))
    expect(urls.at(-1)!.searchParams.get('page')).toBe('1')
  })

  it('suspends a company with a required reason, and shows API errors in the dialog', async () => {
    let status = 'active'
    let calls = 0
    let body: unknown
    server.use(
      http.get(`${api}/organizations/mentorship-hq`, () =>
        HttpResponse.json(ok(company({ status, stats, suspension_reason: status === 'suspended' ? 'Unpaid invoice' : null }))),
      ),
      http.post(`${api}/organizations/mentorship-hq/suspend`, async ({ request }) => {
        body = await request.json()
        if (++calls === 1) return HttpResponse.json(errorBody('invalid_status_change', 'Try again.'), { status: 409 })
        status = 'suspended'
        return HttpResponse.json(ok(company({ status })))
      }),
    )
    visit('/platform/organizations/mentorship-hq')

    await userEvent.click(await screen.findByRole('button', { name: 'Suspend' }))
    const dialog = screen.getByRole('dialog', { name: 'Suspend Mentorship HQ?' })
    const confirm = within(dialog).getByRole('button', { name: 'Suspend' })
    expect(confirm).toBeDisabled()

    await userEvent.type(within(dialog).getByLabelText(/^Reason/), 'Unpaid invoice')
    await userEvent.click(confirm)
    expect(await within(dialog).findByText('Try again.')).toBeInTheDocument()

    await userEvent.click(confirm)
    expect(await screen.findByRole('button', { name: 'Reactivate' })).toBeInTheDocument()
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
    expect(screen.getByText('Reason: Unpaid invoice')).toBeInTheDocument()
    expect(body).toEqual({ reason: 'Unpaid invoice' })
  })

  it('approves a pending company without a reason', async () => {
    let status = 'pending'
    server.use(
      http.get(`${api}/organizations/mentorship-hq`, () => HttpResponse.json(ok(company({ status, stats })))),
      http.post(`${api}/organizations/mentorship-hq/approve`, () => {
        status = 'active'
        return HttpResponse.json(ok(company({ status })))
      }),
    )
    visit('/platform/organizations/mentorship-hq')

    await userEvent.click(await screen.findByRole('button', { name: 'Approve' }))
    await userEvent.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'Approve' }))
    expect(await screen.findByRole('button', { name: 'Suspend' })).toBeInTheDocument()
  })

  it("loads a company's activity only when asked, because opening it is recorded", async () => {
    let opened = 0
    server.use(
      http.get(`${api}/organizations/mentorship-hq`, () => HttpResponse.json(ok(company({ status: 'active', stats })))),
      http.get(`${api}/organizations/mentorship-hq/history`, () => {
        opened++
        return HttpResponse.json(ok([{ id: 'h1', action: 'team.created', actor: { id: 'u1', name: 'Mona Adel' }, subject: { type: 'team', id: 't1', label: 'Frontend' }, reason: null, created_at: at }], onePage))
      }),
    )
    visit('/platform/organizations/mentorship-hq')

    const show = await screen.findByRole('button', { name: 'Show activity' })
    expect(opened).toBe(0)
    await userEvent.click(show)
    expect(await screen.findByText('Mona Adel created the team Frontend')).toBeInTheDocument()
    expect(opened).toBe(1)
  })

  it('lists the accounts of one company and goes back to all of them', async () => {
    const urls: URL[] = []
    server.use(
      http.get(`${api}/users`, ({ request }) => {
        urls.push(new URL(request.url))
        return HttpResponse.json(ok([account({ organizations_count: 2 })], onePage))
      }),
    )
    visit('/platform/users?organization=mentorship-hq')

    expect(await screen.findByRole('link', { name: 'Mona Adel' })).toHaveAttribute('href', '/platform/users/u1')
    expect(urls[0]!.searchParams.get('filter[organization]')).toBe('mentorship-hq')
    await userEvent.click(screen.getByRole('button', { name: 'Show all companies' }))
    await waitFor(() => expect(urls.at(-1)!.searchParams.has('filter[organization]')).toBe(false))
  })

  it("shows an account's companies and devices, and signs it out everywhere", async () => {
    let signedOut = false
    const device = { id: 's1', device_name: 'Chrome on Windows', ip_address: '127.0.0.1', user_agent: null, last_used_at: at, created_at: at }
    server.use(
      http.get(`${api}/users/u1`, () =>
        HttpResponse.json(
          ok(account({ memberships: [{ id: 'm1', status: 'active', role: 'admin', joined_at: at, organization: { id: 'o1', slug: 'mentorship-hq', name: 'Mentorship HQ', status: 'active' } }], sessions: signedOut ? [] : [device] })),
        ),
      ),
      http.post(`${api}/users/u1/revoke-sessions`, () => {
        signedOut = true
        return HttpResponse.json(ok({ revoked: 1 }))
      }),
    )
    visit('/platform/users/u1')

    expect(await screen.findByText('Chrome on Windows')).toBeInTheDocument()
    expect(screen.getByTestId('user-membership')).toHaveTextContent('Mentorship HQ')
    await userEvent.click(screen.getByRole('button', { name: 'Sign out everywhere' }))
    await userEvent.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'Sign out everywhere' }))
    expect(await screen.findByText('Not signed in on any device.')).toBeInTheDocument()
  })

  it('offers no actions on your own account', async () => {
    server.use(http.get(`${api}/users/ops`, () => HttpResponse.json(ok(account({ id: 'ops', name: 'Ops', is_super_admin: true, memberships: [], sessions: [] })))))
    visit('/platform/users/ops')

    expect(await screen.findByRole('heading', { name: 'Ops' })).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Suspend' })).not.toBeInTheDocument()
  })

  it('reads a contact message and marks it handled', async () => {
    let status = 'new'
    server.use(
      http.get(`${api}/contact-messages`, () =>
        HttpResponse.json(
          ok([{ id: 'c1', name: 'Sara Ali', organization: 'Future Skills', email: 'sara@example.com', phone: null, team_size: '16-50', message: 'We would like a demo.', locale: 'en', status, handled_at: null, created_at: at }], onePage),
        ),
      ),
      http.post(`${api}/contact-messages/c1/handle`, () => {
        status = 'handled'
        return HttpResponse.json(ok({}))
      }),
    )
    visit('/platform/contact-messages')

    await userEvent.click(await screen.findByRole('button', { name: 'Sara Ali' }))
    expect(within(screen.getByRole('dialog')).getByRole('link', { name: 'sara@example.com' })).toHaveAttribute('href', 'mailto:sara@example.com')
    await userEvent.click(screen.getByRole('button', { name: 'Mark as handled' }))
    await waitFor(() => expect(screen.getByTestId('contact-row')).toHaveTextContent('Handled'))
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
  })

  it('filters the platform audit log by type', async () => {
    const urls: URL[] = []
    server.use(
      http.get(`${api}/audit-logs`, ({ request }) => {
        urls.push(new URL(request.url))
        return HttpResponse.json(ok([], { pagination: { current_page: 1, per_page: 20, total: 0, last_page: 1 } }))
      }),
    )
    visit('/platform/audit-log')

    expect(await screen.findByText('Nothing recorded yet.')).toBeInTheDocument()
    await userEvent.selectOptions(screen.getByLabelText('Filter by type'), 'users')
    await waitFor(() => expect(urls.at(-1)!.searchParams.get('filter[action]')).toBe('user.suspended,user.reactivated,user.sessions_revoked'))
  })
})
