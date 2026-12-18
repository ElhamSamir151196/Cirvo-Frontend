import { screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { http, HttpResponse } from 'msw'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { env } from '@/config/env'
import { useAuthStore } from '@/features/auth/store/authStore'
import type { AdminOverview } from '@/features/dashboard/types'
import { recordFixture } from '@/test/fixtures/attendance'
import { tokenFixture, userFixture } from '@/test/fixtures/auth'
import { adminSession, ok } from '@/test/fixtures/members'
import { myDayFixture } from '@/test/fixtures/reports'
import { TEST_NOW } from '@/test/fixtures/schedules'
import { renderWithProviders } from '@/test/render'
import { server } from '@/test/server'
import { AppHomePage } from './AppHomePage'

const counts = { scheduled: 2, on_time: 6, late: 4, absent: 1, partial: 1, excused: 0, pending_review: 1 }

const overview = (overrides: Partial<AdminOverview> = {}): AdminOverview => ({
  date: '2026-12-01',
  expected: 14,
  present: 11,
  present_now: 11,
  counts,
  previous_counts: { ...counts, on_time: 4, late: 5 },
  late: [{ record_id: 'r1', member: { id: 'u1', name: 'Karim Adel', phone: '+201000000003' }, session: 'Frontend cohort', counted_lateness_minutes: 15 }],
  absent: [],
  needs_review: [recordFixture({ id: 'p1', status: 'pending_review', disconnects: 4, connected_minutes: 150, member: { id: 'u5', name: 'Nour Ali', role: 'student', team: null } })],
  punctuality: Array.from({ length: 14 }, (_, index) => ({ date: `2026-11-${String(18 + index).padStart(2, '0')}`.replace('2026-11-31', '2026-12-01'), on_time: 5, late: index % 3, absent: index % 2 })),
  live: [{ id: 'u1', name: 'Layla Hassan', role: 'student', team: 'Frontend' }],
  teams: [{ team: { name: 'Frontend', slug: 'frontend' }, punctuality_rate: 82, attendance_rate: 95, connected_minutes: 900, scheduled_minutes: 960 }],
  week: { from: '2026-11-28', to: '2026-12-04' },
  ...overrides,
})

describe('AppHomePage', () => {
  beforeEach(() => {
    vi.useFakeTimers({ toFake: ['Date'] })
    vi.setSystemTime(TEST_NOW)
  })
  afterEach(() => vi.useRealTimers())

  it('gives admins the overview: counts, contacts, review list, live members and teams', async () => {
    useAuthStore.getState().signIn(adminSession(['attendance.adjust', 'members.view']))
    const dates: string[] = []
    server.use(
      http.get(`${env.apiUrl}/teams`, () => HttpResponse.json(ok([{ id: 't1', name: 'Frontend', slug: 'frontend', members_count: 3 }]))),
      http.get(`${env.apiUrl}/dashboard/overview`, ({ request }) => {
        const params = new URL(request.url).searchParams
        dates.push(`${params.get('date')}|${params.get('team') ?? ''}`)
        return HttpResponse.json(ok(overview(params.get('date') === '2026-11-30' ? { date: '2026-11-30', present_now: null, present: 9 } : {})))
      }),
    )
    renderWithProviders(<AppHomePage />)

    expect(await screen.findByRole('heading', { name: 'Good morning, Ali' })).toBeInTheDocument()
    expect(await screen.findByText(/14 members expected today/)).toBeInTheDocument()
    expect(screen.getByText('Present now')).toBeInTheDocument()
    expect(screen.getByText('of 14 expected')).toBeInTheDocument()
    expect(screen.getByText('+2')).toBeInTheDocument()
    expect(screen.getByRole('link', { name: '+201000000003' })).toHaveAttribute('href', 'tel:+201000000003')
    expect(screen.getByTestId('review-item')).toHaveTextContent('Reconnected 4 times · 2h 30m confirmed')
    expect(screen.getByTestId('live-member')).toHaveTextContent('Student · Frontend')
    expect(screen.getByTestId('team-row')).toHaveTextContent('82%')
    expect(screen.getByRole('img', { name: 'Punctuality, last 14 days' })).toBeInTheDocument()

    await userEvent.click(screen.getByRole('button', { name: 'Yesterday' }))
    expect(await screen.findByText('Present')).toBeInTheDocument()
    await userEvent.click(screen.getByRole('tab', { name: 'Frontend' }))
    await vi.waitFor(() => expect(dates.at(-1)).toBe('2026-11-30|frontend'))
  })

  it("gives a student their day: next session with their mentor, this month and today's schedule", async () => {
    const base = userFixture()
    const user = { ...base, memberships: [{ ...base.memberships[0]!, role: 'student' as const, permissions: ['attendance.view_own', 'schedules.view_own'] }] }
    useAuthStore.getState().signIn(tokenFixture({ user }))
    server.use(http.get(`${env.apiUrl}/dashboard/me`, () => HttpResponse.json(ok(myDayFixture()))))
    renderWithProviders(<AppHomePage />)

    expect(await screen.findByText('Your mentor is Omar Haddad.')).toBeInTheDocument()
    expect(screen.getByText(/in 25 min/)).toBeInTheDocument()
    expect(screen.getByRole('link', { name: /Enter the office/ })).toHaveAttribute('href', '/app/office')
    expect(screen.getByText('92%')).toBeInTheDocument()
    expect(screen.getByText('At or above the 80% minimum')).toBeInTheDocument()
    expect(screen.getByText('71h')).toBeInTheDocument()
    expect(screen.getByText('of 76h scheduled')).toBeInTheDocument()
    expect(screen.getByTestId('today-session')).toHaveTextContent('Next')
    expect(screen.queryByText('Students needing follow-up')).not.toBeInTheDocument()
  })

  it('gives a mentor their students and who needs a follow-up', async () => {
    useAuthStore.getState().signIn(adminSession(['attendance.view_own', 'attendance.view_students']))
    server.use(
      http.get(`${env.apiUrl}/dashboard/me`, () =>
        HttpResponse.json(
          ok(
            myDayFixture({
              students: {
                expected: 8,
                present_now: 5,
                present: 6,
                late_today: 2,
                follow_up: [
                  { member: { id: 'u2', name: 'Karim Adel' }, reason: 'late_repeatedly', count: 2 },
                  { member: { id: 'u3', name: 'Mai Samir' }, reason: 'below_minimum', rate: 76 },
                  { member: { id: 'u4', name: 'Hana Fouad' }, reason: 'under_review', date: '2026-11-28' },
                ],
              },
            }),
          ),
        ),
      ),
    )
    renderWithProviders(<AppHomePage />)

    expect(await screen.findByText('You have 1 session today and 8 students expected.')).toBeInTheDocument()
    expect(screen.getByText('Your students present now')).toBeInTheDocument()
    expect(screen.getByText('of 8 expected')).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'View students' })).toHaveAttribute('href', '/app/students-attendance')
    const items = screen.getAllByTestId('follow-up')
    expect(items.map((item) => item.textContent)).toEqual([
      'KAKarim AdelLate 2 times this weekOften late',
      'MSMai Samir76% attendance, below the minimumBelow minimum',
      'HFHana FouadRequested a review of Nov 28 attendanceUnder review',
    ])
  })

  it('welcomes members without a dashboard', async () => {
    const base = userFixture()
    useAuthStore.getState().signIn(tokenFixture({ user: { ...base, memberships: [{ ...base.memberships[0]!, permissions: [] }] } }))
    renderWithProviders(<AppHomePage />)

    expect(screen.getByRole('heading', { name: 'Welcome, Ali Hassan' })).toBeInTheDocument()
    expect(screen.getByTestId('membership')).toBeInTheDocument()
  })
})
