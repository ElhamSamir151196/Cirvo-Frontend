import { screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { http, HttpResponse } from 'msw'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { env } from '@/config/env'
import { useAuthStore } from '@/features/auth/store/authStore'
import { adminSession, countsFixture, memberFixture, ok } from '@/test/fixtures/members'
import { SCHEDULE_ADMIN_PERMISSIONS, TEST_NOW, scheduleFixture, sessionFixture } from '@/test/fixtures/schedules'
import { renderWithProviders } from '@/test/render'
import { server } from '@/test/server'
import { SchedulesPage } from './SchedulesPage'

const cohort = sessionFixture()
const review = sessionFixture({
  id: 's2',
  schedule_id: 'c2',
  title: 'Project review',
  color: 'amber',
  date: '2026-12-02',
  start_time: '18:00',
  end_time: '19:00',
  phase: 'upcoming',
  policy: { ...cohort.policy, start_time: '18:00', end_time: '19:00', grace_minutes: 5 },
})

function mockApi() {
  const requests: { method: string; url: URL; body?: unknown }[] = []
  server.use(
    http.get(`${env.apiUrl}/schedules/calendar`, ({ request }) => {
      requests.push({ method: 'GET', url: new URL(request.url) })
      return HttpResponse.json(ok([cohort, review], { holidays: [{ id: 'h1', date: '2026-12-03', name: 'Public holiday' }] }))
    }),
    http.get(`${env.apiUrl}/organization/settings`, () =>
      HttpResponse.json(ok({ name: 'Bright Academy', timezone: 'Africa/Cairo', locale: 'en', attendance: { grace_period_minutes: 15, minimum_attendance_percent: 75 }, preferences: {} })),
    ),
    http.get(`${env.apiUrl}/members`, () =>
      HttpResponse.json(ok([memberFixture({ user: { id: 'u-omar', name: 'Omar Haddad', phone: '+201', last_login_at: null }, role: 'mentor' })], { counts: countsFixture() })),
    ),
    http.get(`${env.apiUrl}/teams`, () => HttpResponse.json(ok([{ id: 't1', name: 'Backend', slug: 'backend' }]))),
    http.post(`${env.apiUrl}/schedules`, async ({ request }) => {
      requests.push({ method: 'POST', url: new URL(request.url), body: await request.json() })
      return HttpResponse.json(ok(scheduleFixture()), { status: 201 })
    }),
    http.post(`${env.apiUrl}/sessions/:id/cancel`, async ({ request }) => {
      requests.push({ method: 'POST', url: new URL(request.url), body: await request.json() })
      return HttpResponse.json(ok({ ...review, status: 'cancelled', phase: 'cancelled' }))
    }),
  )
  return requests
}

describe('SchedulesPage', () => {
  beforeEach(() => {
    vi.useFakeTimers({ toFake: ['Date'] })
    vi.setSystemTime(TEST_NOW)
    useAuthStore.getState().signIn(adminSession(SCHEDULE_ADMIN_PERMISSIONS))
  })
  afterEach(() => vi.useRealTimers())

  it("shows the week's sessions and holidays, filtered by audience", async () => {
    const requests = mockApi()
    renderWithProviders(<SchedulesPage />)

    expect(await screen.findByText('Frontend cohort')).toBeInTheDocument()
    expect(screen.getByText('Recurring weekly sessions in Africa/Cairo. Changes apply forward; past reports keep their original policy.')).toBeInTheDocument()
    expect(screen.getByText('Project review')).toBeInTheDocument()
    expect(screen.getByText('10 min grace')).toBeInTheDocument() // the 1-hour review is compact: no grace line
    expect(screen.getByText('Public holiday')).toBeInTheDocument()
    expect(screen.getByText('Sat 28')).toBeInTheDocument()
    expect(screen.getByText('Fri 4')).toBeInTheDocument()

    const first = requests[0]!.url.searchParams
    expect([first.get('from'), first.get('to'), first.get('audience')]).toEqual(['2026-11-28', '2026-12-04', 'everyone'])

    await userEvent.click(screen.getByRole('tab', { name: 'Mentors' }))
    await waitFor(() => expect(requests.at(-1)!.url.searchParams.get('audience')).toBe('mentors'))

    await userEvent.click(screen.getByRole('button', { name: 'Next week' }))
    await waitFor(() => expect(requests.at(-1)!.url.searchParams.get('from')).toBe('2026-12-05'))
  })

  it('creates a schedule from the New schedule modal with organization defaults', async () => {
    const requests = mockApi()
    renderWithProviders(<SchedulesPage />)

    await userEvent.click(await screen.findByRole('button', { name: 'New schedule' }))
    const dialog = screen.getByRole('dialog')
    await userEvent.type(within(dialog).getByLabelText('Session name'), 'Backend cohort')
    await userEvent.click(await within(dialog).findByRole('checkbox', { name: /Omar Haddad/ }))
    await userEvent.click(within(dialog).getByRole('checkbox', { name: /Backend/ }))
    await userEvent.click(within(dialog).getByRole('checkbox', { name: 'Tue' })) // default days: Sat–Tue
    await userEvent.click(within(dialog).getByRole('button', { name: 'More' }))
    await userEvent.click(within(dialog).getByRole('button', { name: 'Create schedule' }))

    await waitFor(() => expect(requests.some((request) => request.method === 'POST')).toBe(true))
    expect(requests.find((request) => request.method === 'POST')?.body).toMatchObject({
      title: 'Backend cohort',
      kind: 'recurring',
      timezone: 'Africa/Cairo',
      days: [6, 0, 1, 3],
      start_time: '09:00',
      end_time: '13:00',
      starts_on: '2026-12-01',
      grace_minutes: 20, // 15 from the organization settings, +5
      minimum_attendance_percent: 75,
      user_ids: ['u-omar'],
      team_ids: ['t1'],
    })
  })

  it('cancels one upcoming session with a reason', async () => {
    const requests = mockApi()
    renderWithProviders(<SchedulesPage />)

    await userEvent.click(await screen.findByRole('button', { name: /Project review/ }))
    const dialog = screen.getByRole('dialog')
    expect(within(dialog).getByText('8 people')).toBeInTheDocument()
    await userEvent.click(within(dialog).getByRole('button', { name: 'Cancel this session' }))
    await userEvent.type(within(dialog).getByLabelText('Reason (optional)'), 'Mentor travelling')
    await userEvent.click(within(dialog).getByRole('button', { name: 'Cancel session' }))

    await waitFor(() => expect(requests.some((request) => request.url.pathname.endsWith('/sessions/s2/cancel'))).toBe(true))
    expect(requests.find((request) => request.url.pathname.endsWith('/cancel'))?.body).toEqual({ reason: 'Mentor travelling' })
  })
})
