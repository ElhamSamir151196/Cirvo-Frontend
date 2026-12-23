import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useOrganizationKey } from '@/features/organization/hooks/useCurrentMembership'
import { apiClient } from '@/lib/api/client'
import type { ApiResponse, Pagination } from '@/lib/api/types'
import type { AccessToken, OrganizationRole } from '@/features/auth/types'
import type { Invitation, InvitationPreview, InviteResult, Member, MemberCounts, MemberFilters, Team } from '../types'

/** Query keys start with ['org', slug] so switching organization never shows another company's data. */
const keys = {
  all: (org: string) => ['org', org, 'members'] as const,
  list: (org: string, filters: MemberFilters) => ['org', org, 'members', 'list', filters] as const,
  teams: (org: string) => ['org', org, 'members', 'teams'] as const,
  invitations: (org: string) => ['org', org, 'members', 'invitations'] as const,
}

const filterParams = (filters: MemberFilters) => ({
  'filter[role]': filters.role || undefined,
  'filter[team]': filters.team || undefined,
  'filter[status]': filters.status || undefined,
  'filter[search]': filters.search || undefined,
  page: filters.page ?? 1,
  per_page: 25,
})

export function useMembers(filters: MemberFilters) {
  const org = useOrganizationKey()

  return useQuery({
    queryKey: keys.list(org, filters),
    placeholderData: keepPreviousData,
    queryFn: async () => {
      const { data } = await apiClient.get<ApiResponse<Member[]>>('/members', { params: filterParams(filters) })
      return { members: data.data, counts: data.meta?.counts as MemberCounts, pagination: data.meta?.pagination as Pagination }
    },
  })
}

export function useTeams(enabled = true) {
  const org = useOrganizationKey()

  return useQuery({
    queryKey: keys.teams(org),
    enabled,
    queryFn: async () => (await apiClient.get<ApiResponse<Team[]>>('/teams')).data.data,
  })
}

export function useInvitations(enabled = true) {
  const org = useOrganizationKey()

  return useQuery({
    queryKey: keys.invitations(org),
    enabled,
    queryFn: async () =>
      (await apiClient.get<ApiResponse<Invitation[]>>('/invitations', { params: { 'filter[status]': 'pending', per_page: 100 } })).data.data,
  })
}

/** Every member mutation refreshes the whole members area (list, counters, teams, invitations). */
function useMembersMutation<TInput, TResult>(request: (input: TInput) => Promise<ApiResponse<TResult>>) {
  const org = useOrganizationKey()
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: request,
    onSuccess: () => queryClient.invalidateQueries({ queryKey: keys.all(org) }),
  })
}

export const useUpdateMember = () =>
  useMembersMutation(async ({ id, ...body }: { id: string; role?: OrganizationRole; team_id?: string | null }) =>
    (await apiClient.patch<ApiResponse<Member>>(`/members/${id}`, body)).data,
  )

export type MemberAction = 'suspend' | 'reactivate' | 'remove' | 'revokeSessions'

export const useMemberAction = () =>
  useMembersMutation(async ({ id, action, reason }: { id: string; action: MemberAction; reason?: string }) => {
    const body = reason ? { reason } : {}
    const request = {
      suspend: () => apiClient.post<ApiResponse<unknown>>(`/members/${id}/suspend`, body),
      reactivate: () => apiClient.post<ApiResponse<unknown>>(`/members/${id}/reactivate`),
      remove: () => apiClient.delete<ApiResponse<unknown>>(`/members/${id}`, { data: body }),
      revokeSessions: () => apiClient.delete<ApiResponse<unknown>>(`/members/${id}/sessions`, { data: body }),
    }[action]
    return (await request()).data
  })

export interface NewMember {
  name: string
  phone: string
  country_code: string
  password: string
  role: OrganizationRole
  team_id: string | null
}

/** An account made by the admin, without an invitation. */
export const useCreateMember = () => useMembersMutation(async (body: NewMember) => (await apiClient.post<ApiResponse<Member>>('/members', body)).data)

export const useInviteMembers = () =>
  useMembersMutation(async (body: { phones: string[]; role: OrganizationRole; team_id: string | null; country_code: string }) =>
    (await apiClient.post<ApiResponse<InviteResult>>('/invitations', body)).data,
  )

export const useInvitationAction = () =>
  useMembersMutation(async ({ id, action }: { id: string; action: 'resend' | 'revoke' }) =>
    action === 'resend'
      ? (await apiClient.post<ApiResponse<Invitation>>(`/invitations/${id}/resend`)).data
      : (await apiClient.delete<ApiResponse<Invitation>>(`/invitations/${id}`)).data,
  )

export const useSaveTeam = () =>
  useMembersMutation(async ({ slug, name }: { slug?: string; name: string }) =>
    slug
      ? (await apiClient.patch<ApiResponse<Team>>(`/teams/${slug}`, { name })).data
      : (await apiClient.post<ApiResponse<Team>>('/teams', { name })).data,
  )

export const useDeleteTeam = () =>
  useMembersMutation(async (slug: string) => (await apiClient.delete<ApiResponse<null>>(`/teams/${slug}`)).data)

/** Public invitation link (no organization header needed). */
export const invitationLinkApi = {
  preview: async (token: string) => (await apiClient.get<ApiResponse<InvitationPreview>>(`/invitation-links/${token}`)).data.data,
  accept: async (token: string, body: { name?: string; password: string; password_confirmation?: string; device_name: string }) =>
    (await apiClient.post<ApiResponse<AccessToken>>(`/invitation-links/${token}/accept`, body)).data,
}
