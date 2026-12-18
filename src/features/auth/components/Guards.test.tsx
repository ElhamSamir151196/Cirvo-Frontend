import { screen } from '@testing-library/react'
import { Route, Routes } from 'react-router'
import { describe, expect, it } from 'vitest'
import { tokenFixture, userFixture } from '@/test/fixtures/auth'
import { renderWithProviders } from '@/test/render'
import { useAuthStore } from '../store/authStore'
import { GuestOnly, RequireAuth, RequireSuperAdmin } from './Guards'

function renderAt(route: string) {
  return renderWithProviders(
    <Routes>
      <Route element={<GuestOnly />}>
        <Route path="/login" element={<p>Login page</p>} />
      </Route>
      <Route element={<RequireAuth />}>
        <Route path="/app" element={<p>App page</p>} />
        <Route element={<RequireSuperAdmin />}>
          <Route path="/platform/organizations" element={<p>Platform page</p>} />
        </Route>
      </Route>
    </Routes>,
    { route },
  )
}

describe('route guards', () => {
  it('sends guests to the login page', () => {
    renderAt('/app')
    expect(screen.getByText('Login page')).toBeInTheDocument()
  })

  it('sends signed-in users away from the login page', () => {
    useAuthStore.getState().signIn(tokenFixture())
    renderAt('/login')
    expect(screen.getByText('App page')).toBeInTheDocument()
  })

  it('keeps platform pages for super admins only', () => {
    useAuthStore.getState().signIn(tokenFixture())
    renderAt('/platform/organizations')
    expect(screen.getByText('App page')).toBeInTheDocument()
  })

  it('opens platform pages for a super admin', () => {
    useAuthStore.getState().signIn(tokenFixture({ user: userFixture({ is_super_admin: true, memberships: [] }) }))
    renderAt('/platform/organizations')
    expect(screen.getByText('Platform page')).toBeInTheDocument()
  })
})
