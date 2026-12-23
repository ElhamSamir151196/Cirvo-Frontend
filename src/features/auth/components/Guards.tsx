import { Navigate, Outlet, useLocation } from 'react-router'
import { useAuthStore } from '../store/authStore'
import { useIsAuthenticated } from '../hooks/useAuth'

const FIRST_PASSWORD_PATH = '/first-password'

/**
 * Signed-in users only; others go to /login and come back afterwards. An account made by an admin picks its
 * own password first (the API refuses everything else until then).
 */
export function RequireAuth() {
  const authenticated = useIsAuthenticated()
  const mustChange = useAuthStore((s) => s.user?.must_change_password === true)
  const location = useLocation()

  if (!authenticated) {
    return <Navigate to="/login" replace state={{ from: location.pathname + location.search }} />
  }
  if (mustChange && location.pathname !== FIRST_PASSWORD_PATH) {
    return <Navigate to={FIRST_PASSWORD_PATH} replace state={{ from: location.pathname + location.search }} />
  }
  return <Outlet />
}

/** Login / register / reset pages: a signed-in user is sent to the app, or to the page that asked them to sign in. */
export function GuestOnly() {
  const from = (useLocation().state as { from?: string } | null)?.from
  return useIsAuthenticated() ? <Navigate to={from ?? '/app'} replace /> : <Outlet />
}

/** Platform operator pages. The API enforces this too; this only avoids showing a broken page. */
export function RequireSuperAdmin() {
  const isSuperAdmin = useAuthStore((s) => s.user?.is_super_admin === true)
  return isSuperAdmin ? <Outlet /> : <Navigate to="/app" replace />
}
