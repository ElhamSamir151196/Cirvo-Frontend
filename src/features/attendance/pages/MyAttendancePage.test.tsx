import { screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { http, HttpResponse } from 'msw'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { env } from '@/config/env'
import { useAuthStore } from '@/features/auth/store/authStore'
import { recordFixture } from '@/test/fixtures/attendance'
import { adminSession, ok } from '@/test/fixtures/members'
import { TEST_NOW } from '@/test/fixtures/schedules'
import { renderWithProviders } from '@/test/render'
import { server } from '@/test/server'
import { MyAttendancePage } from './MyAttendancePage'

describe('MyAttendancePage', () => {
  beforeEach(() => {
    vi.useFakeTimers({ toFake: ['Date'] })
    vi.setSystemTime(TEST_NOW)
    useAuthStore.getState().signIn(adminSession(['attendance.view_own']))
  })
  afterEach(() => vi.useRealTimers())

  it('shows punctuality with its trend, the month calendar and recent sessions', async () => {
    const months: string[] = []
    server.use(
      http.get(`${env.apiUrl}/my/attendance`, ({ request }) => {
        const month = new URL(request.url).searchParams.get('month')!
        months.push(month)
        return HttpResponse.json(
          ok(
            {
              month,
              summary: { sessions_counted: 23, sessions_attended: 22, punctuality_rate: 95.7, average_lateness_minutes: 1.2, connected_minutes: 5040 },
              days: month === '2026-12' ? [{ date: '2026-12-01', status: 'late' }] : [],
              sessions: month === '2026-12' ? [recordFixture({ status: 'late', counted_lateness_minutes: 4 })] : [],
            },
            { previous: { sessions_counted: 20, sessions_attended: 20, punctuality_rate: 94, average_lateness_minutes: 0, connected_minutes: 4000 } },
          ),
        )
      }),
    )
    const { container } = renderWithProviders(<MyAttendancePage />)

    expect(await screen.findByText('96%')).toBeInTheDocument()
    expect(screen.getByLabelText('2 points compared with last month')).toHaveTextContent('▲ 2%')
    expect(screen.getByText('22 / 23')).toBeInTheDocument()
    expect(screen.getByText('1 min')).toBeInTheDocument()
    expect(screen.getByText('84h')).toBeInTheDocument()
    expect(screen.getByText('December 2026')).toBeInTheDocument()
    expect(container.querySelector('[data-status="late"]')).toHaveTextContent('1')
    expect(container.querySelector('[aria-current="date"]')).toHaveTextContent('1')
    expect(screen.getByText('Late 4 min')).toBeInTheDocument()
    expect(screen.getByText('Frontend cohort, 6:00 PM')).toBeInTheDocument()

    // Only past months can be browsed.
    expect(screen.getByRole('button', { name: 'Next month' })).toBeDisabled()
    await userEvent.click(screen.getByRole('button', { name: 'Previous month' }))
    expect(await screen.findByText('November 2026')).toBeInTheDocument()
    expect([...new Set(months)]).toEqual(['2026-12', '2026-11'])
    expect(screen.getByText('No sessions this month yet.')).toBeInTheDocument()
  })
})
