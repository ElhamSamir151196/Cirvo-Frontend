import { useQueryClient } from '@tanstack/react-query'
import { useMemo } from 'react'
import { useOrganizationKey } from '@/features/organization/hooks/useCurrentMembership'
import { isOfficeUnavailable, officeKeys, requestTicket } from '../api/officeApi'
import type { WorldModel } from '../types'
import { useWorldConnection, type WorldSource } from './useWorldConnection'

/** A member's connection to the office of a workspace (a new one per workspace). */
export function useWorldSession(workspace: string | undefined, world: WorldModel | undefined) {
  const org = useOrganizationKey()
  const queryClient = useQueryClient()

  const source = useMemo<WorldSource | null>(
    () =>
      workspace
        ? {
            getTicket: () => requestTicket(workspace),
            isUnavailable: isOfficeUnavailable,
            onWorldUpdated: () => void queryClient.invalidateQueries({ queryKey: officeKeys.world(org, workspace) }),
          }
        : null,
    [workspace, org, queryClient],
  )

  return useWorldConnection(source, world)
}
