import { Navigate, Outlet, useLocation } from 'react-router'
import { useAuthStore } from '../store/authStore'
import { useIsAuthenticated } from '../hooks/useAuth'

/** Signed-in users only; others go to /login and come back afterwards. */
export function RequireAuth() {
  const authenticated = useIsAuthenticated()
  const location = useLocation()

  if (!authenticated) {
    return <Navigate to="/login" replace state={{ from: location.pathname + location.search }} />
  }
  return <Outlet />
}

/** Login / register / reset pages: a signed-in user is sent to the app. */
export function GuestOnly() {
  return useIsAuthenticated() ? <Navigate to="/app" replace /> : <Outlet />
}

/** Platform operator pages. The API enforces this too; this only avoids showing a broken page. */
export function RequireSuperAdmin() {
  const isSuperAdmin = useAuthStore((s) => s.user?.is_super_admin === true)
  return isSuperAdmin ? <Outlet /> : <Navigate to="/app" replace />
}
