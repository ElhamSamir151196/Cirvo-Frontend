import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useOrganizationKey } from '@/features/organization/hooks/useCurrentMembership'
import type { AccessToken } from '@/features/auth/types'
import type { MediaToken, WorldModel, WorldTicket } from '@/features/office/types'
import { ApiError, apiClient } from '@/lib/api/client'
import type { ApiResponse } from '@/lib/api/types'
import type { AccessLink, AccessLinkStats, GuestLinkPreview, GuestSession, JoinedGuest, LinkDestination, NewAccessLink } from '../types'

const keys = {
  all: (org: string) => ['org', org, 'access-links'] as const,
  guests: (org: string, link: string) => ['org', org, 'access-links', link, 'guests'] as const,
}

export function useAccessLinks({ enabled = true, everyMs = 15_000 } = {}) {
  const org = useOrganizationKey()

  return useQuery({
    queryKey: keys.all(org),
    enabled,
    // Waiting guests should show up without a reload.
    refetchInterval: everyMs,
    queryFn: async () => {
      const { data } = await apiClient.get<ApiResponse<AccessLink[]>>('/access-links', { params: { per_page: 100 } })
      return { links: data.data, stats: data.meta?.stats as AccessLinkStats }
    },
  })
}

export function useLinkGuests(linkId: string | null) {
  const org = useOrganizationKey()

  return useQuery({
    queryKey: keys.guests(org, linkId ?? ''),
    enabled: !!linkId,
    refetchInterval: 5_000,
    queryFn: async () => (await apiClient.get<ApiResponse<GuestSession[]>>(`/access-links/${linkId}/guests`)).data.data,
  })
}

function useLinksMutation<TInput, TResult>(request: (input: TInput) => Promise<TResult>) {
  const org = useOrganizationKey()
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: request,
    onSuccess: () => queryClient.invalidateQueries({ queryKey: keys.all(org) }),
  })
}

export const useCreateAccessLink = () =>
  useLinksMutation(async (body: NewAccessLink) => (await apiClient.post<ApiResponse<{ link: AccessLink; url: string }>>('/access-links', body)).data.data)

export const useRevokeAccessLink = () =>
  useLinksMutation(async (id: string) => (await apiClient.delete<ApiResponse<AccessLink>>(`/access-links/${id}`)).data)

export const useDecideGuest = () =>
  useLinksMutation(async ({ link, guest, decision }: { link: string; guest: string; decision: 'approve' | 'deny' }) =>
    (await apiClient.post<ApiResponse<GuestSession>>(`/access-links/${link}/guests/${guest}/${decision}`)).data,
  )

export const guestKeys = {
  session: (guestToken: string | null) => ['guest-session', guestToken] as const,
  world: (guestToken: string) => ['guest-session', guestToken, 'world'] as const,
}

const asGuest = (guestToken: string) => ({ headers: { 'X-Guest-Token': guestToken } })

/** The office for an approved guest (their one room). */
export const guestOfficeApi = {
  world: async (guestToken: string) => (await apiClient.get<ApiResponse<WorldModel>>('/guest-session/world', asGuest(guestToken))).data.data,
  ticket: async (guestToken: string) => (await apiClient.post<ApiResponse<WorldTicket>>('/guest-session/world/ticket', {}, asGuest(guestToken))).data.data,
  mediaToken: async (guestToken: string, pass: string) => (await apiClient.post<ApiResponse<MediaToken>>('/guest-session/media/token', { pass }, asGuest(guestToken))).data.data,
}

/** The visit is over, or the office isn't set up: don't keep retrying. */
export const isGuestOfficeUnavailable = (error: unknown) => error instanceof ApiError && [403, 404, 410, 503].includes(error.status)

/** Public link endpoints (no organization header needed). */
export const publicLinksApi = {
  guestPreview: async (token: string) => (await apiClient.get<ApiResponse<GuestLinkPreview>>(`/guest-links/${token}`)).data.data,
  joinAsGuest: async (token: string, displayName: string) =>
    (await apiClient.post<ApiResponse<JoinedGuest>>(`/guest-links/${token}/join`, { display_name: displayName })).data.data,
  guestSession: async (guestToken: string) =>
    (await apiClient.get<ApiResponse<Omit<JoinedGuest, 'token'>>>('/guest-session', asGuest(guestToken))).data.data,
  consumePasswordless: async (token: string, deviceName: string) =>
    (await apiClient.post<ApiResponse<AccessToken>>(`/passwordless-links/${token}/consume`, { device_name: deviceName })).data,
  resolvePrivate: async (code: string) => (await apiClient.get<ApiResponse<LinkDestination>>(`/private-links/${code}`)).data.data,
}
