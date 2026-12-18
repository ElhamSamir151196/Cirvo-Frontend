import { screen, within } from '@testing-library/react'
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
import { AttendancePage } from './AttendancePage'

const counts = { scheduled: 0, on_time: 1, late: 1, absent: 0, partial: 0, excused: 0, pending_review: 1 }
const records = [
  recordFixture(),
  recordFixture({ id: 'a2', member: { id: 'u2', name: 'Karim Adel', role: 'student', team: null }, first_join: '18:15', counted_lateness_minutes: 5, status: 'late' }),
  recordFixture({
    id: 'a3',
    member: { id: 'u3', name: 'Nour Hany', role: 'student', team: null },
    disconnects: 4,
    status: 'pending_review',
    review_reason: 'correction_requested',
    pending_request: { id: 'r1', requested_status: 'excused', reason: 'She was at the clinic', requested_by: 'Omar', created_at: '2026-12-01T21:00:00Z' },
  }),
]

function mockApi() {
  const calls: { url: URL; body?: unknown }[] = []
  server.use(
    http.get(`${env.apiUrl}/attendance`, ({ request }) => {
      calls.push({ url: new URL(request.url) })
      return HttpResponse.json(ok(records, { date: '2026-12-01', counts }))
    }),
    http.get(`${env.apiUrl}/teams`, () => HttpResponse.json(ok([{ id: 't1', name: 'Frontend', slug: 'frontend', members_count: 1 }]))),
    http.get(`${env.apiUrl}/attendance/correction-requests`, () => HttpResponse.json(ok([{ id: 'r1', requested_status: 'excused', reason: 'x', requested_by: 'Omar', created_at: '', record: records[2] }]))),
    http.get(`${env.apiUrl}/attendance/records/:id`, ({ params }) => HttpResponse.json(ok(records.find((record) => record.id === params.id)))),
    http.post(`${env.apiUrl}/attendance/records/:id/adjust`, async ({ request }) => {
      calls.push({ url: new URL(request.url), body: await request.json() })
      return HttpResponse.json(ok(recordFixture({ id: 'a2', status: 'on_time', adjusted: true })))
    }),
    http.post(`${env.apiUrl}/attendance/correction-requests/:id/approve`, ({ request }) => {
      calls.push({ url: new URL(request.url) })
      return HttpResponse.json(ok(records[2]))
    }),
  )
  return calls
}

describe('AttendancePage', () => {
  beforeEach(() => {
    vi.useFakeTimers({ toFake: ['Date'] })
    vi.setSystemTime(TEST_NOW)
    useAuthStore.getState().signIn(adminSession(['attendance.adjust', 'reports.export', 'members.view']))
  })
  afterEach(() => vi.useRealTimers())

  it("shows today's members with lateness, connected time, statuses and counts", async () => {
    const calls = mockApi()
    renderWithProviders(<AttendancePage />)

    expect(await screen.findByRole('heading', { name: "Today's attendance" })).toBeInTheDocument()
    const rows = await screen.findAllByTestId('attendance-row')
    expect(rows).toHaveLength(3)
    expect(within(rows[0]!).getByText('6:07 PM')).toBeInTheDocument()
    expect(within(rows[0]!).getByText('On time')).toBeInTheDocument()
    expect(within(rows[0]!).getByText('3h 53m')).toBeInTheDocument()
    expect(within(rows[1]!).getByText('Late 5 min')).toBeInTheDocument()
    expect(within(rows[2]!).getByText('Pending review')).toBeInTheDocument()
    expect(calls[0]!.url.searchParams.get('date')).toBe('2026-12-01')
    expect(screen.getByText('1 edit request from a mentor is waiting for you.')).toBeInTheDocument()

    await userEvent.selectOptions(screen.getByLabelText('Status'), 'late')
    expect(calls.at(-1)!.url.searchParams.get('status')).toBe('late')
  })

  it('requires a reason and sends only the changed fields when adjusting', async () => {
    const calls = mockApi()
    renderWithProviders(<AttendancePage />)

    await userEvent.click(await screen.findByRole('button', { name: 'Adjust attendance of Karim Adel' }))
    const dialog = await screen.findByRole('dialog')
    await userEvent.click(within(dialog).getByRole('button', { name: 'Save correction' }))
    expect(within(dialog).getByText('Change the status, the first join or the connected time.')).toBeInTheDocument()

    await userEvent.selectOptions(within(dialog).getByLabelText('Status'), 'on_time')
    await userEvent.type(within(dialog).getByLabelText('Reason (required)'), 'Network outage in the lab')
    await userEvent.click(within(dialog).getByRole('button', { name: 'Save correction' }))

    await vi.waitFor(() => expect(calls.find((call) => call.body)?.body).toEqual({ reason: 'Network outage in the lab', status: 'on_time' }))
    expect(calls.find((call) => call.body)!.url.pathname).toMatch(/records\/a2\/adjust$/)
  })

  it("approves a mentor's pending request from the adjust dialog", async () => {
    const calls = mockApi()
    renderWithProviders(<AttendancePage />)

    await userEvent.click(await screen.findByRole('button', { name: 'Adjust attendance of Nour Hany' }))
    const request = await screen.findByTestId('pending-request')
    expect(within(request).getByText('“She was at the clinic”')).toBeInTheDocument()
    await userEvent.click(within(request).getByRole('button', { name: 'Approve' }))

    await vi.waitFor(() => expect(calls.some((call) => call.url.pathname.endsWith('/correction-requests/r1/approve'))).toBe(true))
  })

  it('shows the visible rows as CSV to copy', async () => {
    mockApi()
    renderWithProviders(<AttendancePage />)

    await screen.findAllByTestId('attendance-row')
    await userEvent.click(screen.getByRole('button', { name: 'Export CSV' }))
    const dialog = await screen.findByRole('dialog', { name: 'CSV ready' })
    expect(within(dialog).getByLabelText('CSV content').textContent).toContain('Karim Adel,,Frontend cohort,18:00,18:15,5,233,0,late')
  })
})
