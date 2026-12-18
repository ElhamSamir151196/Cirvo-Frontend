import { useQuery } from '@tanstack/react-query'
import { useOrganizationKey } from '@/features/organization/hooks/useCurrentMembership'
import { ApiError, apiClient } from '@/lib/api/client'
import type { ApiResponse } from '@/lib/api/types'
import type { WorldModel, WorldTicket } from '../types'

export const officeKeys = {
  world: (org: string, workspace: string) => ['org', org, 'world', workspace] as const,
}

/** The office to draw and walk in. */
export function useWorld(workspace: string | undefined) {
  const org = useOrganizationKey()

  return useQuery({
    queryKey: officeKeys.world(org, workspace ?? ''),
    enabled: !!workspace,
    queryFn: async () => (await apiClient.get<ApiResponse<WorldModel>>(`/workspaces/${workspace}/world`)).data.data,
  })
}

/** A one-time ticket for the world server (one per connection). */
export const requestTicket = async (workspace: string) => (await apiClient.post<ApiResponse<WorldTicket>>(`/workspaces/${workspace}/world/ticket`)).data.data

/** The office can't be used at all (not configured, workspace gone, no access): don't keep retrying. */
export const isOfficeUnavailable = (error: unknown) => error instanceof ApiError && [403, 404, 503].includes(error.status)
