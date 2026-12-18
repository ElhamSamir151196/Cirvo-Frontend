import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { apiClient } from '@/lib/api/client'
import type { ApiResponse } from '@/lib/api/types'

export interface PlatformOrganization {
  id: string
  slug: string
  name: string
  status: 'pending' | 'active' | 'rejected' | 'suspended'
  expected_students: string | null
  owner: { id: string; name: string; phone: string } | null
  rejection_reason: string | null
  created_at: string
}

const keys = { pending: ['platform', 'organizations', 'pending'] as const }

export function usePendingOrganizations() {
  return useQuery({
    queryKey: keys.pending,
    queryFn: async () =>
      (await apiClient.get<ApiResponse<PlatformOrganization[]>>('/platform/organizations', { params: { 'filter[status]': 'pending', per_page: 50 } }))
        .data,
  })
}

export function useReviewOrganization() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: async ({ slug, decision, reason }: { slug: string; decision: 'approve' | 'reject'; reason?: string }) =>
      (await apiClient.post<ApiResponse<PlatformOrganization>>(`/platform/organizations/${slug}/${decision}`, reason ? { reason } : {})).data,
    onSuccess: () => queryClient.invalidateQueries({ queryKey: keys.pending }),
  })
}
