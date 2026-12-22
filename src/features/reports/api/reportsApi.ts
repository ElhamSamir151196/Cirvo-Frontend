import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useOrganizationKey } from '@/features/organization/hooks/useCurrentMembership'
import { apiClient } from '@/lib/api/client'
import type { ApiResponse } from '@/lib/api/types'
import type { AttendanceReport, ReportDelivery, ReportFilters, ReportPeriod, ReportSchedule } from '../types'

const keys = {
  report: (org: string, period: ReportPeriod, date: string, filters: ReportFilters) => ['org', org, 'reports', 'attendance', period, date, filters] as const,
  schedules: (org: string) => ['org', org, 'reports', 'schedules'] as const,
}

const params = (period: ReportPeriod, date: string, filters: ReportFilters) => ({
  period,
  date,
  ...Object.fromEntries(Object.entries(filters).filter(([, value]) => value !== '')),
})

/** One report window with its chart series. */
export function useAttendanceReport(period: ReportPeriod, date: string, filters: ReportFilters) {
  const org = useOrganizationKey()

  return useQuery({
    queryKey: keys.report(org, period, date, filters),
    placeholderData: (previous) => previous,
    queryFn: async () => (await apiClient.get<ApiResponse<AttendanceReport>>('/reports/attendance', { params: params(period, date, filters) })).data.data,
  })
}

/** Downloads the report as a CSV file (the API builds it, so it matches the screen). */
export async function downloadReportCsv(period: ReportPeriod, date: string, filters: ReportFilters) {
  const response = await apiClient.get<Blob>('/reports/attendance/export', { params: params(period, date, filters), responseType: 'blob' })
  const url = URL.createObjectURL(response.data)
  const link = document.createElement('a')
  link.href = url
  link.download = `attendance-${period}-${date}.csv`
  link.click()
  URL.revokeObjectURL(url)
}

export function useReportSchedules(enabled = true) {
  const org = useOrganizationKey()

  return useQuery({
    queryKey: keys.schedules(org),
    enabled,
    queryFn: async () => {
      const response = (await apiClient.get<ApiResponse<ReportSchedule[]>>('/reports/schedules')).data

      return { schedules: response.data, deliveries: (response.meta?.deliveries as ReportDelivery[] | undefined) ?? [] }
    },
  })
}

function useScheduleMutation<TInput, TResult>(request: (input: TInput) => Promise<TResult>) {
  const org = useOrganizationKey()
  const queryClient = useQueryClient()

  return useMutation({ mutationFn: request, onSuccess: () => queryClient.invalidateQueries({ queryKey: keys.schedules(org) }) })
}

export const useCreateReportSchedule = () =>
  useScheduleMutation(async (input: { frequency: ReportPeriod; recipients: string }) => (await apiClient.post<ApiResponse<ReportSchedule>>('/reports/schedules', input)).data)

/** Sends a schedule's report right away. Resolves with the delivery, which may have `failed`. */
export const useSendReportNow = () =>
  useScheduleMutation(async (id: string) => (await apiClient.post<ApiResponse<ReportDelivery>>(`/reports/schedules/${id}/send`)).data.data)

export const useDeleteReportSchedule = () => useScheduleMutation(async (id: string) => (await apiClient.delete(`/reports/schedules/${id}`)).data)
