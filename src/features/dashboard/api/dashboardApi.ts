import { useQuery } from '@tanstack/react-query'
import { useOrganizationKey } from '@/features/organization/hooks/useCurrentMembership'
import { apiClient } from '@/lib/api/client'
import type { ApiResponse } from '@/lib/api/types'
import type { AdminOverview, MyDay } from '../types'

/** Home screens follow live attendance, so they refresh every minute. */
const LIVE_REFRESH_MS = 60_000

export function useAdminOverview(date: string, team: string) {
  const org = useOrganizationKey()

  return useQuery({
    queryKey: ['org', org, 'attendance', 'overview', date, team],
    refetchInterval: LIVE_REFRESH_MS,
    placeholderData: (previous) => previous,
    queryFn: async () => (await apiClient.get<ApiResponse<AdminOverview>>('/dashboard/overview', { params: { date, ...(team ? { team } : {}) } })).data.data,
  })
}

export function useMyDay({ enabled = true, everyMs = LIVE_REFRESH_MS } = {}) {
  const org = useOrganizationKey()

  return useQuery({
    queryKey: ['org', org, 'attendance', 'my-day'],
    enabled,
    refetchInterval: everyMs,
    queryFn: async () => (await apiClient.get<ApiResponse<MyDay>>('/dashboard/me')).data.data,
  })
}
