import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useOrganizationKey } from '@/features/organization/hooks/useCurrentMembership'
import { apiClient } from '@/lib/api/client'
import type { ApiResponse } from '@/lib/api/types'
import type { Absence, AbsenceType, Audience, Calendar, Holiday, Schedule, ScheduleForm, ScheduledSession } from '../types'

const keys = {
  all: (org: string) => ['org', org, 'schedules'] as const,
  calendar: (org: string, from: string, to: string, audience: Audience) => ['org', org, 'schedules', 'calendar', from, to, audience] as const,
  schedule: (org: string, id: string) => ['org', org, 'schedules', 'rule', id] as const,
  mine: (org: string, from: string, to: string) => ['org', org, 'schedules', 'mine', from, to] as const,
  holidays: (org: string) => ['org', org, 'schedules', 'holidays'] as const,
  absences: (org: string) => ['org', org, 'schedules', 'absences'] as const,
}

const toCalendar = (response: ApiResponse<ScheduledSession[]>): Calendar => ({
  sessions: response.data,
  holidays: (response.meta?.holidays as Holiday[] | undefined) ?? [],
})

/** Everyone's sessions between two local dates (admin calendar). */
export function useCalendar(from: string, to: string, audience: Audience) {
  const org = useOrganizationKey()

  return useQuery({
    queryKey: keys.calendar(org, from, to, audience),
    queryFn: async () => toCalendar((await apiClient.get<ApiResponse<ScheduledSession[]>>('/schedules/calendar', { params: { from, to, audience } })).data),
  })
}

/** The signed-in member's sessions ("My schedule" / "My sessions"). */
export function useMySessions(from: string, to: string) {
  const org = useOrganizationKey()

  return useQuery({
    queryKey: keys.mine(org, from, to),
    queryFn: async () => toCalendar((await apiClient.get<ApiResponse<ScheduledSession[]>>('/my/sessions', { params: { from, to } })).data),
  })
}

export function useSchedule(id: string | null) {
  const org = useOrganizationKey()

  return useQuery({
    queryKey: keys.schedule(org, id ?? ''),
    enabled: !!id,
    queryFn: async () => (await apiClient.get<ApiResponse<Schedule>>(`/schedules/${id}`)).data.data,
  })
}

export function useHolidays(enabled = true) {
  const org = useOrganizationKey()

  return useQuery({ queryKey: keys.holidays(org), enabled, queryFn: async () => (await apiClient.get<ApiResponse<Holiday[]>>('/holidays')).data.data })
}

export function useAbsences(enabled = true) {
  const org = useOrganizationKey()

  return useQuery({ queryKey: keys.absences(org), enabled, queryFn: async () => (await apiClient.get<ApiResponse<Absence[]>>('/absences')).data.data })
}

/** Any schedule change can move sessions, so every mutation refreshes the whole schedules area. */
function useScheduleMutation<TInput, TResult>(request: (input: TInput) => Promise<ApiResponse<TResult>>) {
  const org = useOrganizationKey()
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: request,
    onSuccess: () => queryClient.invalidateQueries({ queryKey: keys.all(org) }),
  })
}

export const useSaveSchedule = () =>
  useScheduleMutation(async ({ id, form }: { id?: string; form: ScheduleForm }) =>
    (id ? await apiClient.put<ApiResponse<Schedule>>(`/schedules/${id}`, form) : await apiClient.post<ApiResponse<Schedule>>('/schedules', form)).data,
  )

export const useDeleteSchedule = () => useScheduleMutation(async (id: string) => (await apiClient.delete<ApiResponse<null>>(`/schedules/${id}`)).data)

export const useChangeSession = () =>
  useScheduleMutation(async ({ id, action, reason }: { id: string; action: 'cancel' | 'restore'; reason?: string }) =>
    (await apiClient.post<ApiResponse<ScheduledSession>>(`/sessions/${id}/${action}`, action === 'cancel' ? { reason: reason || null } : {})).data,
  )

export const useAddHoliday = () =>
  useScheduleMutation(async (body: { date: string; name: string }) => (await apiClient.post<ApiResponse<Holiday>>('/holidays', body)).data)

export const useRemoveHoliday = () => useScheduleMutation(async (id: string) => (await apiClient.delete<ApiResponse<null>>(`/holidays/${id}`)).data)

export interface NewAbsence {
  user_id: string
  type: AbsenceType
  starts_on: string
  ends_on: string
  reason?: string
}

export const useAddAbsence = () => useScheduleMutation(async (body: NewAbsence) => (await apiClient.post<ApiResponse<Absence>>('/absences', body)).data)

export const useRemoveAbsence = () => useScheduleMutation(async (id: string) => (await apiClient.delete<ApiResponse<null>>(`/absences/${id}`)).data)
