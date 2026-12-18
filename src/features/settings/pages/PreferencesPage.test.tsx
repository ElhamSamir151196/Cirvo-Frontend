import { screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { http, HttpResponse } from 'msw'
import { beforeEach, describe, expect, it } from 'vitest'
import { env } from '@/config/env'
import { useAuthStore } from '@/features/auth/store/authStore'
import { adminSession, ok } from '@/test/fixtures/members'
import { renderWithProviders } from '@/test/render'
import { server } from '@/test/server'
import type { OrganizationSettings } from '../api/settingsApi'
import { PreferencesPage } from './PreferencesPage'

const saved: OrganizationSettings = {
  name: 'Bright Academy',
  timezone: 'Africa/Cairo',
  locale: 'en',
  attendance: {
    grace_period_minutes: 10,
    heartbeat_interval_seconds: 30,
    minimum_attendance_percent: 80,
    track_idle_time: true,
    allow_breaks: true,
    lateness_alerts_for_mentors: false,
  },
  preferences: { recording_consent_notice: true, daily_email_summary: true, two_factor_required: false },
}

describe('PreferencesPage', () => {
  beforeEach(() => useAuthStore.getState().signIn(adminSession()))

  it('sends only the changed fields', async () => {
    let patch: Record<string, unknown> = {}
    server.use(
      http.get(`${env.apiUrl}/organization/settings`, () => HttpResponse.json(ok(saved))),
      http.patch(`${env.apiUrl}/organization/settings`, async ({ request }) => {
        patch = (await request.json()) as Record<string, unknown>
        return HttpResponse.json(
          ok({ ...saved, attendance: { ...saved.attendance, grace_period_minutes: 15 }, preferences: { ...saved.preferences, two_factor_required: true } }, undefined, 'Preferences saved.'),
        )
      }),
      http.get(`${env.apiUrl}/auth/me`, () => HttpResponse.json(ok(adminSession().user))),
    )
    renderWithProviders(<PreferencesPage />)

    const save = await screen.findByRole('button', { name: 'Save changes' })
    expect(save).toBeDisabled()

    const grace = screen.getByLabelText('Grace period (min)')
    await userEvent.clear(grace)
    await userEvent.type(grace, '15')
    await userEvent.click(screen.getByRole('switch', { name: 'Two-step verification' }))
    await userEvent.click(save)

    expect(await screen.findByText('Preferences saved.')).toBeInTheDocument()
    expect(patch).toEqual({ attendance: { grace_period_minutes: 15 }, preferences: { two_factor_required: true } })
    await waitFor(() => expect(screen.getByRole('button', { name: 'Save changes' })).toBeDisabled())
  })

  it('shows field errors from the API', async () => {
    server.use(
      http.get(`${env.apiUrl}/organization/settings`, () => HttpResponse.json(ok(saved))),
      http.patch(`${env.apiUrl}/organization/settings`, () =>
        HttpResponse.json(
          { success: false, message: 'The given data is invalid.', code: 'validation_error', errors: { 'attendance.grace_period_minutes': ['The grace period field must not be greater than 120.'] } },
          { status: 422 },
        ),
      ),
    )
    renderWithProviders(<PreferencesPage />)

    const grace = await screen.findByLabelText('Grace period (min)')
    await userEvent.clear(grace)
    await userEvent.type(grace, '500')
    await userEvent.click(screen.getByRole('button', { name: 'Save changes' }))

    expect(await screen.findByText('The grace period field must not be greater than 120.')).toBeInTheDocument()
  })
})
