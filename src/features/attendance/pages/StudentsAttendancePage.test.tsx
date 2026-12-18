import { screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { http, HttpResponse } from 'msw'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { env } from '@/config/env'
import { useAuthStore } from '@/features/auth/store/authStore'
import { errorBody } from '@/test/fixtures/auth'
import { recordFixture } from '@/test/fixtures/attendance'
import { adminSession, ok } from '@/test/fixtures/members'
import { TEST_NOW } from '@/test/fixtures/schedules'
import { renderWithProviders } from '@/test/render'
import { server } from '@/test/server'
import { StudentsAttendancePage } from './StudentsAttendancePage'

const records = [
  recordFixture(),
  recordFixture({ id: 'a2', member: { id: 'u2', name: 'Karim Adel', role: 'student', team: null }, first_join: '18:15', counted_lateness_minutes: 5, status: 'late' }),
]

describe('StudentsAttendancePage', () => {
  beforeEach(() => {
    vi.useFakeTimers({ toFake: ['Date'] })
    vi.setSystemTime(TEST_NOW)
    useAuthStore.getState().signIn(adminSession(['attendance.view_students', 'attendance.view_own']))
  })
  afterEach(() => vi.useRealTimers())

  it("shows the mentor's students and sends an edit request with a reason", async () => {
    const bodies: unknown[] = []
    let attempts = 0
    server.use(
      http.get(`${env.apiUrl}/attendance/students`, () =>
        HttpResponse.json(ok(records, { date: '2026-12-01', counts: { expected: 8, present: 5, late: 1, absent: 2, average_connected_minutes: 192 } })),
      ),
      http.post(`${env.apiUrl}/attendance/records/a2/correction-requests`, async ({ request }) => {
        attempts += 1
        bodies.push(await request.json())
        if (attempts === 1) return HttpResponse.json(errorBody('validation_error', 'Invalid', { reason: ['The reason field is required.'] }), { status: 422 })
        return HttpResponse.json(ok(records[1]), { status: 201 })
      }),
    )
    renderWithProviders(<StudentsAttendancePage />)

    expect(await screen.findByRole('heading', { name: "Students' attendance" })).toBeInTheDocument()
    expect(await screen.findByText('Frontend cohort, today. Admins make changes; you can request one with a reason.')).toBeInTheDocument()
    expect(screen.getByText('of 8')).toBeInTheDocument()
    expect(screen.getByText('3h 12m')).toBeInTheDocument()
    expect(screen.getAllByTestId('student-row')).toHaveLength(2)
    expect(screen.queryByRole('button', { name: /^Adjust/ })).not.toBeInTheDocument()

    await userEvent.click(screen.getByRole('button', { name: 'Request an edit for Karim Adel' }))
    const dialog = await screen.findByRole('dialog')
    await userEvent.click(within(dialog).getByRole('button', { name: 'Send request' }))
    expect(await within(dialog).findByText('The reason field is required.')).toBeInTheDocument()

    await userEvent.selectOptions(within(dialog).getByLabelText('Suggested status'), 'on_time')
    await userEvent.type(within(dialog).getByLabelText('Reason (required)'), 'He was in the lab with me')
    await userEvent.click(within(dialog).getByRole('button', { name: 'Send request' }))

    await vi.waitFor(() => expect(bodies.at(-1)).toEqual({ reason: 'He was in the lab with me', status: 'on_time' }))
  })
})
