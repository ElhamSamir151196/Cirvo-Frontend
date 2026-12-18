import { screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { http, HttpResponse } from 'msw'
import { beforeEach, describe, expect, it } from 'vitest'
import { env } from '@/config/env'
import { useAuthStore } from '@/features/auth/store/authStore'
import { adminSession, ok } from '@/test/fixtures/members'
import { renderWithProviders } from '@/test/render'
import { server } from '@/test/server'
import { AuditLogPage } from './AuditLogPage'

const entry = {
  id: 'a1',
  action: 'member.role_changed',
  actor: { id: 'u1', name: 'Mona Adel' },
  subject: { type: 'organization_member', id: 'm1', label: 'Layla Mansour' },
  before: { role: 'student' },
  after: { role: 'mentor' },
  reason: 'Promoted after demo day',
  created_at: new Date().toISOString(),
}

describe('AuditLogPage', () => {
  beforeEach(() => useAuthStore.getState().signIn(adminSession()))

  it('renders each entry as a sentence with before → after values', async () => {
    const urls: URL[] = []
    server.use(
      http.get(`${env.apiUrl}/audit-logs`, ({ request }) => {
        urls.push(new URL(request.url))
        return HttpResponse.json(ok([entry], { pagination: { current_page: 1, per_page: 20, total: 1, last_page: 1 } }))
      }),
    )
    renderWithProviders(<AuditLogPage />)

    expect(await screen.findByText('Mona Adel changed the role of Layla Mansour')).toBeInTheDocument()
    expect(screen.getByText('Student')).toHaveClass('line-through')
    expect(screen.getByText('Mentor')).toBeInTheDocument()
    expect(screen.getByText('Reason: Promoted after demo day')).toBeInTheDocument()

    await userEvent.selectOptions(screen.getByLabelText('Filter by type'), 'teams')
    await waitFor(() => expect(urls.at(-1)?.searchParams.get('filter[action]')).toBe('team.created,team.renamed,team.deleted'))
  })

  it('loads more pages', async () => {
    server.use(
      http.get(`${env.apiUrl}/audit-logs`, ({ request }) => {
        const page = Number(new URL(request.url).searchParams.get('page'))
        return HttpResponse.json(
          ok([{ ...entry, id: `a${page}`, action: page === 1 ? 'team.created' : 'settings.updated', subject: { type: 't', id: 't', label: 'Frontend' }, before: null, after: null, reason: null }], {
            pagination: { current_page: page, per_page: 1, total: 2, last_page: 2 },
          }),
        )
      }),
    )
    renderWithProviders(<AuditLogPage />)

    expect(await screen.findByText('Mona Adel created the team Frontend')).toBeInTheDocument()
    await userEvent.click(screen.getByRole('button', { name: 'Load more' }))
    expect(await screen.findByText('Mona Adel updated the preferences')).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Load more' })).not.toBeInTheDocument()
  })
})
