import { useQuery } from '@tanstack/react-query'
import { useOrganizationKey } from '@/features/organization/hooks/useCurrentMembership'
import { ApiError, apiClient } from '@/lib/api/client'
import type { ApiResponse } from '@/lib/api/types'
import type { MediaToken, WorldModel, WorldTicket } from '../types'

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

/** A media join token for the conversation the world server put you in (`pass` from its `media` message). */
export const requestMediaToken = async (pass: string) => (await apiClient.post<ApiResponse<MediaToken>>('/media/token', { pass })).data.data

/** Audio and video aren't configured on the server. */
export const isMediaUnavailable = (error: unknown) => error instanceof ApiError && error.status === 503

/** The pass expired or no longer fits where you stand: ask the world server for a new one. */
export const isPassRefused = (error: unknown) => error instanceof ApiError && error.code === 'media_pass_invalid'
