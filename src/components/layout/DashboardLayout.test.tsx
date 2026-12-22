import { screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { Route, Routes } from 'react-router'
import { describe, expect, it } from 'vitest'
import { useAuthStore } from '@/features/auth/store/authStore'
import { userFixture, tokenFixture } from '@/test/fixtures/auth'
import { adminSession } from '@/test/fixtures/members'
import { renderWithProviders } from '@/test/render'
import { DashboardLayout } from './DashboardLayout'
import { useSidebar } from './sidebarStore'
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

  it('folds the sidebar to icons, keeps the links usable and remembers the choice', async () => {
    useSidebar.setState({ collapsed: false })
    useAuthStore.getState().signIn(adminSession())
    renderLayout()
    expect(screen.getByRole('link', { name: 'Members' })).not.toHaveAttribute('title')

    await userEvent.click(screen.getByRole('button', { name: 'Collapse sidebar' }))
    expect(screen.getByRole('link', { name: 'Members' })).toHaveAttribute('title', 'Members')
    expect(JSON.parse(localStorage.getItem('cirvo.sidebar')!).state.collapsed).toBe(true)

    const expand = screen.getByRole('button', { name: 'Expand sidebar' })
    expect(expand).toHaveAttribute('aria-expanded', 'false')
    await userEvent.click(expand)
    expect(screen.getByRole('button', { name: 'Collapse sidebar' })).toBeInTheDocument()
    expect(JSON.parse(localStorage.getItem('cirvo.sidebar')!).state.collapsed).toBe(false)
  })
})

describe('parsePhones', () => {
  it('splits by line and comma and drops blanks', () => {
    expect(parsePhones(' 0100 \n\n+20 11 5555 0202, 0122 \n ')).toEqual(['0100', '+20 11 5555 0202', '0122'])
  })
})
