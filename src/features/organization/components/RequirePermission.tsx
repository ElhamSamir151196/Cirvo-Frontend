import { Navigate, Outlet } from 'react-router'
import { useCurrentMembership } from '../hooks/useCurrentMembership'

/** Hides a screen the current role can't use (the API enforces the same permission). */
export function RequirePermission({ permission }: { permission: string }) {
  const { can } = useCurrentMembership()
  return can(permission) ? <Outlet /> : <Navigate to="/app" replace />
}
