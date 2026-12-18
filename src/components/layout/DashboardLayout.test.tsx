import { screen } from '@testing-library/react'
import { Route, Routes } from 'react-router'
import { describe, expect, it } from 'vitest'
import { useAuthStore } from '@/features/auth/store/authStore'
import { userFixture, tokenFixture } from '@/test/fixtures/auth'
import { adminSession } from '@/test/fixtures/members'
import { renderWithProviders } from '@/test/render'
import { DashboardLayout } from './DashboardLayout'
import { parsePhones } from '@/features/members/utils/parsePhones'

const renderLayout = () =>
  renderWithProviders(
    <Routes>
      <Route element={<DashboardLayout />}>
        <Route path="/app" element={<p>Overview body</p>} />
      </Route>
    </Routes>,
    { route: '/app' },
  )

describe('DashboardLayout', () => {
  it('shows admin screens to an admin', () => {
    useAuthStore.getState().signIn(adminSession())
    renderLayout()

    const nav = screen.getAllByRole('navigation', { name: 'Main navigation' })[0]!
    expect(nav).toHaveTextContent('Members')
    expect(screen.getAllByRole('link', { name: 'Audit log' })[0]).toHaveAttribute('href', '/app/audit-log')
    expect(screen.getAllByRole('link', { name: 'Preferences' })[0]).toHaveAttribute('href', '/app/preferences')
    expect(screen.getByText('Bright Academy')).toBeInTheDocument()
  })

  it('hides admin screens from a student', () => {
    const base = userFixture()
    const user = { ...base, memberships: [{ ...base.memberships[0]!, role: 'student' as const, permissions: ['office.enter', 'schedules.view_own'] }] }
    useAuthStore.getState().signIn(tokenFixture({ user }))
    renderLayout()

    expect(screen.queryByRole('link', { name: 'Members' })).not.toBeInTheDocument()
    expect(screen.queryByRole('link', { name: 'Audit log' })).not.toBeInTheDocument()
    // Students get their own schedule, not the admin Schedules screen.
    expect(screen.getByRole('link', { name: 'My schedule' })).toHaveAttribute('href', '/app/my-schedule')
    expect(screen.queryByRole('link', { name: 'Schedules' })).not.toBeInTheDocument()
    expect(screen.queryByText('My sessions')).not.toBeInTheDocument()
  })
})

describe('parsePhones', () => {
  it('splits by line and comma and drops blanks', () => {
    expect(parsePhones(' 0100 \n\n+20 11 5555 0202, 0122 \n ')).toEqual(['0100', '+20 11 5555 0202', '0122'])
  })
})
