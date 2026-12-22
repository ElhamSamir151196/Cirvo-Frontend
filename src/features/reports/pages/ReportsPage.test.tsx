import { fireEvent, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { http, HttpResponse } from 'msw'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { env } from '@/config/env'
import { useAuthStore } from '@/features/auth/store/authStore'
import { errorBody } from '@/test/fixtures/auth'
import { adminSession, ok } from '@/test/fixtures/members'
import { reportFixture } from '@/test/fixtures/reports'
import { TEST_NOW } from '@/test/fixtures/schedules'
import { renderWithProviders } from '@/test/render'
import { server } from '@/test/server'
import { ReportsPage } from './ReportsPage'

describe('ReportsPage', () => {
  beforeEach(() => {
    vi.useFakeTimers({ toFake: ['Date'] })
    vi.setSystemTime(TEST_NOW)
  })
  afterEach(() => vi.useRealTimers())

  it('shows a week with charts and a row per member, and switches period and week', async () => {
    useAuthStore.getState().signIn(adminSession(['reports.view', 'reports.export', 'attendance.adjust']))
    const requests: URLSearchParams[] = []
    server.use(
      http.get(`${env.apiUrl}/teams`, () => HttpResponse.json(ok([]))),
      http.get(`${env.apiUrl}/reports/attendance`, ({ request }) => {
        const params = new URL(request.url).searchParams
        requests.push(params)
        return HttpResponse.json(ok(params.get('period') === 'monthly' ? reportFixture({ period: 'monthly', from: '2026-12-01', to: '2026-12-31', members: [] }) : reportFixture()))
      }),
    )
    renderWithProviders(<ReportsPage />)

    expect(await screen.findByRole('heading', { name: 'Reports' })).toBeInTheDocument()
    expect(await screen.findByText('Nov 28 – Dec 4, 2026', { selector: 'span' })).toBeInTheDocument()
    expect(requests[0]!.get('period')).toBe('weekly')
    expect(requests[0]!.get('date')).toBe('2026-12-01')

    const rows = screen.getAllByTestId('report-row')
    expect(rows).toHaveLength(2)
    expect(within(rows[0]!).getByText('Layla Hassan')).toBeInTheDocument()
    expect(within(rows[0]!).getByText('3 / 3')).toBeInTheDocument()
    expect(within(rows[0]!).getByText('12h / 12h')).toBeInTheDocument()
    expect(within(rows[1]!).getByText('33.3%')).toBeInTheDocument()
    expect(screen.getByTestId('punctuality-rate')).toHaveTextContent('50%')

    // Charts: an accessible image, a legend, and a hover tooltip with the numbers.
    expect(screen.getAllByRole('img', { name: 'Scheduled hours vs verified connected hours' })).toHaveLength(1)
    fireEvent.mouseEnter(screen.getAllByTestId('chart-hit').at(7)!)
    const tooltip = await screen.findByRole('tooltip')
    expect(tooltip).toHaveTextContent('Nov 28 – Dec 4, 2026')
    expect(tooltip).toHaveTextContent('Scheduled24h')
    expect(tooltip).toHaveTextContent('Connected22h')

    // The current week is the latest one.
    expect(screen.getByRole('button', { name: 'Next period' })).toBeDisabled()
    await userEvent.click(screen.getByRole('button', { name: 'Previous period' }))
    await vi.waitFor(() => expect(requests.at(-1)!.get('date')).toBe('2026-11-24'))

    await userEvent.click(screen.getByRole('tab', { name: 'Monthly' }))
    expect(await screen.findByText('No finished sessions in this period.')).toBeInTheDocument()
    expect(requests.at(-1)!.get('period')).toBe('monthly')
  })

  it('hides export and email schedules without reports.export (mentors)', async () => {
    useAuthStore.getState().signIn(adminSession(['reports.view', 'attendance.view_students']))
    server.use(http.get(`${env.apiUrl}/reports/attendance`, () => HttpResponse.json(ok(reportFixture()))))
    renderWithProviders(<ReportsPage />)

    expect(await screen.findAllByTestId('report-row')).toHaveLength(2)
    expect(screen.queryByRole('button', { name: 'Export CSV' })).not.toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Email schedule' })).not.toBeInTheDocument()
    expect(screen.queryByLabelText('Team')).not.toBeInTheDocument()
  })

  it('schedules the report by email and lists the active schedules', async () => {
    useAuthStore.getState().signIn(adminSession(['reports.view', 'reports.export']))
    const bodies: unknown[] = []
    let schedules: unknown[] = []
    let sends = 0
    server.use(
      http.get(`${env.apiUrl}/reports/attendance`, () => HttpResponse.json(ok(reportFixture()))),
      http.get(`${env.apiUrl}/reports/schedules`, () =>
        HttpResponse.json(ok(schedules, { deliveries: [{ id: 'd1', schedule_id: 'x', from: '2026-11-21', to: '2026-11-27', recipients: ['ops@acme.test'], status: 'failed', error: 'SMTP down', created_at: '2026-11-28T05:00:00Z' }] })),
      ),
      http.post(`${env.apiUrl}/reports/schedules`, async ({ request }) => {
        const body = (await request.json()) as { recipients: string }
        bodies.push(body)
        if (body.recipients === 'nope') return HttpResponse.json(errorBody('validation_error', 'Invalid', { 'recipients.0': ['The recipients.0 field must be a valid email address.'] }), { status: 422 })
        schedules = [{ id: 'x', frequency: 'weekly', recipients: ['ops@acme.test'], team: null, next_run_at: '2026-12-05T05:00:00Z', last_sent_at: null }]
        return HttpResponse.json(ok(schedules[0]), { status: 201 })
      }),
      http.post(`${env.apiUrl}/reports/schedules/x/send`, () => {
        sends += 1
        const failed = sends === 1
        return HttpResponse.json(ok({ id: `s${sends}`, schedule_id: 'x', from: '2026-11-21', to: '2026-11-27', recipients: ['ops@acme.test'], status: failed ? 'failed' : 'sent', error: failed ? 'BREVO_API_KEY is not set.' : null, created_at: '2026-12-01T09:00:00Z' }))
      }),
    )
    renderWithProviders(<ReportsPage />)

    await userEvent.click(await screen.findByRole('button', { name: 'Email schedule' }))
    const dialog = await screen.findByRole('dialog')
    expect(within(dialog).getByText('Send this report automatically.')).toBeInTheDocument()
    expect(await within(dialog).findByText('Failed')).toBeInTheDocument()

    await userEvent.type(within(dialog).getByLabelText('Recipients'), 'nope')
    await userEvent.click(within(dialog).getByRole('button', { name: 'Schedule report' }))
    expect(await within(dialog).findByText('The recipients.0 field must be a valid email address.')).toBeInTheDocument()

    await userEvent.clear(within(dialog).getByLabelText('Recipients'))
    await userEvent.type(within(dialog).getByLabelText('Recipients'), 'ops@acme.test')
    await userEvent.click(within(dialog).getByRole('button', { name: 'Schedule report' }))

    expect(await within(dialog).findByText('Report scheduled.')).toBeInTheDocument()
    expect(bodies.at(-1)).toEqual({ frequency: 'weekly', recipients: 'ops@acme.test' })
    expect(await within(dialog).findByTestId('report-schedule')).toHaveTextContent('Weekly (last week\'s report)')

    // "Send now" reports a failed delivery as a failure, and a good one as sent.
    const sendNow = () => within(dialog).getByRole('button', { name: "Send the Weekly (last week's report) schedule now" })
    await userEvent.click(sendNow())
    expect(await within(dialog).findByText('The report could not be sent. BREVO_API_KEY is not set.')).toBeInTheDocument()
    await userEvent.click(sendNow())
    expect(await within(dialog).findByText('Report sent to ops@acme.test.')).toBeInTheDocument()
  })
})
