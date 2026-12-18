import { useEffect, useMemo } from 'react'
import { useAuthStore } from '@/features/auth/store/authStore'
import type { Membership } from '@/features/auth/types'
import { useOrganizationStore } from '../store/organizationStore'

/** Memberships the user can work in: active membership in an active organization. */
export const usableMemberships = (memberships: Membership[] = []) =>
  memberships.filter((m) => m.status === 'active' && m.organization.status === 'active')

/**
 * The membership of the selected organization, with a permission helper.
 * Falls back to the first usable membership when nothing (or something stale) is selected,
 * and keeps the store in sync so API calls send the right X-Organization header.
 */
export function useCurrentMembership() {
  const user = useAuthStore((s) => s.user)
  const slug = useOrganizationStore((s) => s.slug)
  const select = useOrganizationStore((s) => s.select)

  const memberships = useMemo(() => usableMemberships(user?.memberships), [user])
  const current = memberships.find((m) => m.organization.slug === slug) ?? memberships[0] ?? null

  useEffect(() => {
    const wanted = current?.organization.slug ?? null
    if (wanted !== slug) select(wanted)
  }, [current, slug, select])

  const permissions = useMemo(() => new Set(current?.permissions ?? []), [current])

  return {
    memberships,
    current,
    organization: current?.organization ?? null,
    role: current?.role ?? null,
    can: (permission: string) => permissions.has(permission),
    select,
  }
}

/** Prefix for tenant query keys, so data of another organization is never shown after switching. */
export const useOrganizationKey = () => useOrganizationStore((s) => s.slug ?? 'none')
