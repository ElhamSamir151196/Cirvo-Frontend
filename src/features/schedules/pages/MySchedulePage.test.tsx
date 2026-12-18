import { screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { http, HttpResponse } from 'msw'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { env } from '@/config/env'
import { useAuthStore } from '@/features/auth/store/authStore'
import { adminSession, ok } from '@/test/fixtures/members'
import { TEST_NOW, sessionFixture } from '@/test/fixtures/schedules'
import { renderWithProviders } from '@/test/render'
import { server } from '@/test/server'
import { MySchedulePage } from './MySchedulePage'

const sessions = [
  sessionFixture({ excused: false }),
  sessionFixture({ id: 's2', date: '2026-12-01', start_time: '18:00', end_time: '22:00', phase: 'upcoming', excused: true }),
  sessionFixture({ id: 's3', title: 'Project review', color: 'amber', date: '2026-12-02', phase: 'upcoming', members_count: 4, excused: false }),
]

function mockApi() {
  const urls: URL[] = []
  server.use(
    http.get(`${env.apiUrl}/my/sessions`, ({ request }) => {
      urls.push(new URL(request.url))
      return HttpResponse.json(ok(sessions, { holidays: [] }))
    }),
  )
  return urls
}

describe('MySchedulePage', () => {
  beforeEach(() => {
    vi.useFakeTimers({ toFake: ['Date'] })
    vi.setSystemTime(TEST_NOW)
  })
  afterEach(() => vi.useRealTimers())

  it("shows a student's week as a calendar, with excused sessions marked", async () => {
    useAuthStore.getState().signIn(adminSession(['schedules.view_own', 'attendance.view_own']))
    const urls = mockApi()
    renderWithProviders(<MySchedulePage />)

    expect(await screen.findByRole('heading', { name: 'My schedule' })).toBeInTheDocument()
    expect(screen.getByText("Your weekly times in Cairo time. You'll get a notification if anything changes.")).toBeInTheDocument()
    expect(await screen.findByText('Excused')).toBeInTheDocument()
    expect(urls[0]!.searchParams.get('from')).toBe('2026-11-28')

    await userEvent.click(screen.getByRole('tab', { name: 'Next week' }))
    expect(urls.at(-1)!.searchParams.get('from')).toBe('2026-12-05')
  })

  it("lists a mentor's sessions with status and the right action", async () => {
    useAuthStore.getState().signIn(adminSession(['schedules.view_own', 'attendance.view_students']))
    mockApi()
    renderWithProviders(<MySchedulePage />)

    expect(await screen.findByRole('heading', { name: 'My sessions' })).toBeInTheDocument()
    expect(await screen.findByText('Done')).toBeInTheDocument()
    expect(screen.getByText('Today')).toBeInTheDocument()
    expect(screen.getByText('Upcoming')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Join' })).toBeDisabled()
    expect(screen.getByText('4 expected')).toBeInTheDocument()
    expect(screen.getByRole('tab', { name: 'Past' })).toBeInTheDocument()

    await userEvent.click(screen.getAllByRole('button', { name: 'Details' })[0]!)
    expect(screen.getByRole('dialog')).toHaveTextContent('Minimum attendance80%')
  })
})
