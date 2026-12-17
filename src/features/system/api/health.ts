import { useQuery } from '@tanstack/react-query'
import { apiClient } from '@/lib/api/client'
import type { ApiResponse } from '@/lib/api/types'

export interface HealthStatus {
  status: 'ok'
  app: string
  version: string
  locale: string
  time: string
}

export const fetchHealth = async (): Promise<HealthStatus> => {
  const { data } = await apiClient.get<ApiResponse<HealthStatus>>('/health')
  return data.data
}

export const healthQueryKey = ['system', 'health'] as const

export const useHealth = () =>
  useQuery({
    queryKey: healthQueryKey,
    queryFn: fetchHealth,
    retry: false,
  })
