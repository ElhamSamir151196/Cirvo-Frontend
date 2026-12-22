import { keepPreviousData, useInfiniteQuery, useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { apiClient } from '@/lib/api/client'
import type { ApiResponse } from '@/lib/api/types'
import type { ContactMessage, HistoryEntry, PlatformAuditEntry, PlatformOrganization, PlatformOverviewData, PlatformUser } from '../types'

export interface ListFilters {
  search: string
  status: string
  page: number
}

const HISTORY = 'history'

/** `filter[…]` query params, without the empty ones. */
const filterParams = (filters: Record<string, string>) =>
  Object.fromEntries(Object.entries(filters).flatMap(([key, value]) => (value ? [[`filter[${key}]`, value]] : [])))

const list = async <T>(url: string, params: Record<string, unknown>) => {
  const response = (await apiClient.get<ApiResponse<T[]>>(url, { params })).data
  return { items: response.data, pagination: response.meta?.pagination }
}

export function usePlatformOverview() {
  return useQuery({
    queryKey: ['platform', 'overview'],
    queryFn: async () => (await apiClient.get<ApiResponse<PlatformOverviewData>>('/platform/overview')).data.data,
  })
}

export function usePlatformOrganizations({ search, status, page }: ListFilters, perPage = 15) {
  return useQuery({
    queryKey: ['platform', 'organizations', { search, status, page, perPage }],
    placeholderData: keepPreviousData,
    queryFn: () => list<PlatformOrganization>('/platform/organizations', { page, per_page: perPage, ...filterParams({ search, status }) }),
  })
}

export function usePlatformOrganization(slug: string) {
  return useQuery({
    queryKey: ['platform', 'organization', slug],
    queryFn: async () => (await apiClient.get<ApiResponse<PlatformOrganization>>(`/platform/organizations/${slug}`)).data.data,
  })
}

export function usePlatformUsers({ search, status, organization, page }: ListFilters & { organization: string }) {
  return useQuery({
    queryKey: ['platform', 'users', { search, status, organization, page }],
    placeholderData: keepPreviousData,
    queryFn: () => list<PlatformUser>('/platform/users', { page, per_page: 15, ...filterParams({ search, status, organization }) }),
  })
}

export function usePlatformUser(id: string) {
  return useQuery({
    queryKey: ['platform', 'user', id],
    queryFn: async () => (await apiClient.get<ApiResponse<PlatformUser>>(`/platform/users/${id}`)).data.data,
  })
}

export function useContactMessages({ search, status, page }: ListFilters) {
  return useQuery({
    queryKey: ['platform', 'contact-messages', { search, status, page }],
    placeholderData: keepPreviousData,
    queryFn: () => list<ContactMessage>('/platform/contact-messages', { page, per_page: 15, ...filterParams({ search, status }) }),
  })
}

export function usePlatformAuditLog(actions: string, perPage = 20) {
  return useInfiniteQuery({
    queryKey: ['platform', 'audit', { actions, perPage }],
    initialPageParam: 1,
    queryFn: ({ pageParam }) => list<PlatformAuditEntry>('/platform/audit-logs', { page: pageParam, per_page: perPage, ...filterParams({ action: actions }) }),
    getNextPageParam: nextPage,
  })
}

/**
 * Activity of a company or an account. The API records every opening in the platform audit log, so it
 * loads only when asked (`enabled`) and never refetches by itself.
 */
export function usePlatformHistory(kind: 'organizations' | 'users', id: string, enabled: boolean) {
  return useInfiniteQuery({
    queryKey: ['platform', HISTORY, kind, id],
    enabled,
    staleTime: Infinity,
    refetchOnWindowFocus: false,
    refetchOnReconnect: false,
    initialPageParam: 1,
    queryFn: ({ pageParam }) => list<HistoryEntry>(`/platform/${kind}/${id}/history`, { page: pageParam, per_page: 20 }),
    getNextPageParam: nextPage,
  })
}

export type OrganizationAction = 'approve' | 'reject' | 'suspend' | 'reactivate'
export type UserAction = 'suspend' | 'reactivate' | 'revoke-sessions'

export const useOrganizationAction = () =>
  usePlatformMutation(
    async ({ slug, action, reason }: { slug: string; action: OrganizationAction; reason?: string }) =>
      (await apiClient.post<ApiResponse<PlatformOrganization>>(`/platform/organizations/${slug}/${action}`, reason ? { reason } : {})).data,
  )

export const useUserAction = () =>
  usePlatformMutation(
    async ({ id, action, reason }: { id: string; action: UserAction; reason?: string }) =>
      (await apiClient.post<ApiResponse<unknown>>(`/platform/users/${id}/${action}`, reason ? { reason } : {})).data,
  )

export const useHandleContactMessage = () =>
  usePlatformMutation(async (id: string) => (await apiClient.post<ApiResponse<ContactMessage>>(`/platform/contact-messages/${id}/handle`)).data)

/** Every change refreshes the platform screens, except the activity history (see usePlatformHistory). */
function usePlatformMutation<Input, Output>(mutationFn: (input: Input) => Promise<Output>) {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn,
    onSuccess: () => queryClient.invalidateQueries({ predicate: ({ queryKey }) => queryKey[0] === 'platform' && queryKey[1] !== HISTORY }),
  })
}

function nextPage({ pagination }: { pagination?: { current_page: number; last_page: number } }) {
  return pagination && pagination.current_page < pagination.last_page ? pagination.current_page + 1 : undefined
}
