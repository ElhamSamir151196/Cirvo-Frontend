import { useInfiniteQuery } from '@tanstack/react-query'
import { useOrganizationKey } from '@/features/organization/hooks/useCurrentMembership'
import { apiClient } from '@/lib/api/client'
import type { ApiResponse } from '@/lib/api/types'

export interface AuditEntry {
  id: string
  action: string
  actor: { id: string; name: string | null } | null
  subject: { type: string; id: string; label: string | null } | null
  before: Record<string, unknown> | null
  after: Record<string, unknown> | null
  reason: string | null
  created_at: string
}

/** Audit log pages, newest first ("Load more" fetches the next page). */
export function useAuditLog(actions: string) {
  const org = useOrganizationKey()

  return useInfiniteQuery({
    queryKey: ['org', org, 'audit', actions],
    initialPageParam: 1,
    queryFn: async ({ pageParam }) =>
      (
        await apiClient.get<ApiResponse<AuditEntry[]>>('/audit-logs', {
          params: { page: pageParam, per_page: 20, 'filter[action]': actions || undefined },
        })
      ).data,
    getNextPageParam: (last) => {
      const pagination = last.meta?.pagination
      return pagination && pagination.current_page < pagination.last_page ? pagination.current_page + 1 : undefined
    },
  })
}
