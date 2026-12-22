import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useOrganizationKey } from '@/features/organization/hooks/useCurrentMembership'
import { apiClient } from '@/lib/api/client'
import type { ApiResponse } from '@/lib/api/types'
import type { AdjustForm, AttendanceRecord, AttendanceStatus, CorrectionRequestItem, DayFilters, MyAttendance, StatusCounts, StudentCounts } from '../types'

const keys = {
  all: (org: string) => ['org', org, 'attendance'] as const,
  day: (org: string, date: string, filters: DayFilters) => ['org', org, 'attendance', 'day', date, filters] as const,
  students: (org: string, date: string) => ['org', org, 'attendance', 'students', date] as const,
  mine: (org: string, month: string) => ['org', org, 'attendance', 'mine', month] as const,
  requests: (org: string) => ['org', org, 'attendance', 'requests'] as const,
}

/** Statuses change while sessions run (heartbeats), so open attendance screens refresh every minute. */
const LIVE_REFRESH_MS = 60_000

const withoutEmpty = (filters: DayFilters) => Object.fromEntries(Object.entries(filters).filter(([, value]) => value !== ''))

/** Every member's attendance on one local date (admin "Today's attendance"). */
export function useDayAttendance(date: string, filters: DayFilters) {
  const org = useOrganizationKey()

  return useQuery({
    queryKey: keys.day(org, date, filters),
    refetchInterval: LIVE_REFRESH_MS,
    queryFn: async () => {
      const response = (await apiClient.get<ApiResponse<AttendanceRecord[]>>('/attendance', { params: { date, ...withoutEmpty(filters) } })).data

      return { records: response.data, counts: response.meta?.counts as StatusCounts }
    },
  })
}

/** Students of the sessions the signed-in mentor is part of ("Students' attendance"). */
export function useStudentsAttendance(date: string) {
  const org = useOrganizationKey()

  return useQuery({
    queryKey: keys.students(org, date),
    refetchInterval: LIVE_REFRESH_MS,
    queryFn: async () => {
      const response = (await apiClient.get<ApiResponse<AttendanceRecord[]>>('/attendance/students', { params: { date } })).data

      return { records: response.data, counts: response.meta?.counts as StudentCounts }
    },
  })
}

/** The signed-in member's month ("My attendance"). */
export function useMyAttendance(month: string) {
  const org = useOrganizationKey()

  return useQuery({
    queryKey: keys.mine(org, month),
    queryFn: async (): Promise<MyAttendance> => {
      const response = (await apiClient.get<ApiResponse<Omit<MyAttendance, 'previous'>>>('/my/attendance', { params: { month } })).data

      return { ...response.data, previous: response.meta?.previous as MyAttendance['previous'] }
    },
  })
}

/** Pending "Request edit"s waiting for an admin. */
export function useCorrectionRequests(enabled = true, everyMs: number | false = false) {
  const org = useOrganizationKey()

  return useQuery({
    queryKey: keys.requests(org),
    enabled,
    refetchInterval: everyMs,
    queryFn: async () => (await apiClient.get<ApiResponse<CorrectionRequestItem[]>>('/attendance/correction-requests')).data.data,
  })
}

/** One record with its correction history. */
export function useAttendanceRecord(id: string | null) {
  const org = useOrganizationKey()

  return useQuery({
    queryKey: [...keys.all(org), 'record', id],
    enabled: !!id,
    queryFn: async () => (await apiClient.get<ApiResponse<AttendanceRecord>>(`/attendance/records/${id}`)).data.data,
  })
}

/** A correction changes counts and lists everywhere, so every mutation refreshes the attendance area. */
function useAttendanceMutation<TInput>(request: (input: TInput) => Promise<ApiResponse<AttendanceRecord>>) {
  const org = useOrganizationKey()
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: request,
    onSuccess: () => queryClient.invalidateQueries({ queryKey: keys.all(org) }),
  })
}

export const useAdjustAttendance = () =>
  useAttendanceMutation(async ({ id, form }: { id: string; form: AdjustForm }) => (await apiClient.post<ApiResponse<AttendanceRecord>>(`/attendance/records/${id}/adjust`, form)).data)

export const useRequestEdit = () =>
  useAttendanceMutation(
    async ({ id, reason, status }: { id: string; reason: string; status?: AttendanceStatus }) =>
      (await apiClient.post<ApiResponse<AttendanceRecord>>(`/attendance/records/${id}/correction-requests`, { reason, status })).data,
  )

export const useDecideRequest = () =>
  useAttendanceMutation(
    async ({ id, decision, reason }: { id: string; decision: 'approve' | 'reject'; reason?: string }) =>
      (await apiClient.post<ApiResponse<AttendanceRecord>>(`/attendance/correction-requests/${id}/${decision}`, decision === 'reject' ? { reason } : {})).data,
  )
