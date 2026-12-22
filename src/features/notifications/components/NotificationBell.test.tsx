import { screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { http, HttpResponse } from 'msw'
import { afterEach, describe, expect, it } from 'vitest'
import { env } from '@/config/env'
import { DashboardLayout } from '@/components/layout/DashboardLayout'
import { useAuthStore } from '@/features/auth/store/authStore'
import i18n from '@/i18n'
import { useTheme } from '@/lib/theme/themeStore'
import { adminSession, ok } from '@/test/fixtures/members'
import { renderWithProviders } from '@/test/render'
import { server } from '@/test/server'

const get = (path: string, data: unknown) => http.get(`${env.apiUrl}${path}`, () => HttpResponse.json(ok(data)))
const link = { id: 'l1', type: 'guest', name: 'Open day', status: 'active', pending_guests_count: 2 }

afterEach(async () => {
  useTheme.setState({ theme: 'light' })
  await i18n.changeLanguage('en')
})

describe('Top bar', () => {
  it('shows what needs you, and lets a waiting guest in without leaving the page', async () => {
    useAuthStore.getState().signIn(adminSession(['office.enter', 'access_links.manage', 'attendance.adjust', 'messages.send']))
    let decided = ''
    server.use(
      http.get(`${env.apiUrl}/access-links`, () => HttpResponse.json(ok([decided ? { ...link, pending_guests_count: 0 } : link, { ...link, id: 'l2', status: 'revoked' }]))),
      get('/access-links/l1/guests', [{ id: 'g1', display_name: 'Nadia Visitor', status: 'pending' }]),
      http.post(`${env.apiUrl}/access-links/l1/guests/g1/:decision`, ({ params }) => {
        decided = String(params.decision)
        return HttpResponse.json(ok({ id: 'g1', display_name: 'Nadia Visitor', status: 'approved' }))
      }),
      get('/attendance/correction-requests', [{ id: 'c1' }]),
      get('/messages/unread', { unread_total: 3 }),
      get('/dashboard/me', { next_session: { id: 's1', title: 'Weekly review', starts_at: new Date(Date.now() + 10 * 60_000).toISOString() } }),
    )
    renderWithProviders(<DashboardLayout />)

    await userEvent.click(await screen.findByRole('button', { name: 'Notifications, 7 new' }))
    const panel = screen.getByRole('region', { name: 'Notifications' })
    expect(within(panel).getAllByRole('listitem').map((item) => item.textContent)).toEqual([
      '2 guests are waiting to come inOpen day',
      'Starts in 10 minutesWeekly review',
      '1 attendance edit requestWaiting for your decision',
      '3 unread messagesOpen Messages',
    ])
    expect(within(panel).getByRole('link', { name: /unread messages/ })).toHaveAttribute('href', '/app/messages')

    await userEvent.click(within(panel).getByRole('button', { name: /guests are waiting/ }))
    expect(panel).not.toBeInTheDocument()
    await screen.findByText('Nadia Visitor')
    await userEvent.click(within(screen.getByRole('dialog')).getAllByRole('button')[1]!)
    await waitFor(() => expect(decided).toBe('approve'))
    expect(await screen.findByRole('button', { name: 'Notifications, 5 new' })).toBeInTheDocument()
  })

  it('asks only for what the role may see, and says when there is nothing', async () => {
    useAuthStore.getState().signIn(adminSession(['messages.send']))
    const asked: string[] = []
    server.use(
      get('/messages/unread', { unread_total: 0 }),
      http.get(`${env.apiUrl}/:page`, ({ params }) => {
        asked.push(String(params.page))
        return HttpResponse.json(ok([]))
      }),
    )
    renderWithProviders(<DashboardLayout />)

    await userEvent.click(await screen.findByRole('button', { name: 'Notifications' }))
    expect(await screen.findByText('Nothing needs you right now.')).toBeInTheDocument()
    await userEvent.keyboard('{Escape}')
    expect(screen.queryByText('Nothing needs you right now.')).not.toBeInTheDocument()
    expect(asked).not.toContain('access-links')
  })

  it('switches the language and dark mode with one press', async () => {
    useAuthStore.getState().signIn(adminSession([]))
    const { container } = renderWithProviders(<DashboardLayout />)

    await userEvent.click(screen.getByRole('button', { name: 'Dark mode' }))
    expect(container.firstChild).toHaveClass('app-dark')
    expect(localStorage.getItem('cirvo.site-theme')).toContain('dark')

    expect(screen.getByRole('button', { name: 'English' })).toHaveAttribute('aria-pressed', 'true')
    await userEvent.click(screen.getByRole('button', { name: 'العربية' }))
    expect(document.documentElement.dir).toBe('rtl')
    expect(screen.getByRole('button', { name: 'العربية' })).toHaveAttribute('aria-pressed', 'true')
    await userEvent.click(screen.getByRole('button', { name: 'الوضع الفاتح' }))
    expect(container.firstChild).not.toHaveClass('app-dark')
  })
})
