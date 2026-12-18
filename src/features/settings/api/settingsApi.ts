import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { authKeys } from '@/features/auth/hooks/useAuth'
import { useOrganizationKey } from '@/features/organization/hooks/useCurrentMembership'
import { apiClient } from '@/lib/api/client'
import type { ApiResponse } from '@/lib/api/types'

export interface OrganizationSettings {
  name: string
  timezone: string
  locale: 'en' | 'ar'
  attendance: {
    grace_period_minutes: number
    heartbeat_interval_seconds: number
    minimum_attendance_percent: number
    track_idle_time: boolean
    allow_breaks: boolean
    lateness_alerts_for_mentors: boolean
  }
  preferences: {
    recording_consent_notice: boolean
    daily_email_summary: boolean
    two_factor_required: boolean
  }
}

export type SettingsPatch = Partial<Omit<OrganizationSettings, 'attendance' | 'preferences'>> & {
  attendance?: Partial<OrganizationSettings['attendance']>
  preferences?: Partial<OrganizationSettings['preferences']>
}

export function useOrganizationSettings() {
  const org = useOrganizationKey()

  return useQuery({
    queryKey: ['org', org, 'settings'],
    queryFn: async () => (await apiClient.get<ApiResponse<OrganizationSettings>>('/organization/settings')).data.data,
  })
}

export function useUpdateOrganizationSettings() {
  const org = useOrganizationKey()
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: async (patch: SettingsPatch) => (await apiClient.patch<ApiResponse<OrganizationSettings>>('/organization/settings', patch)).data,
    onSuccess: (response) => {
      queryClient.setQueryData(['org', org, 'settings'], response.data)
      // Name / time zone appear in the sidebar (they come from /auth/me).
      void queryClient.invalidateQueries({ queryKey: authKeys.me })
      void queryClient.invalidateQueries({ queryKey: ['org', org, 'audit'] })
    },
  })
}

/** Only the fields that differ from the saved settings (so the audit log lists real changes). */
export function diffSettings(saved: OrganizationSettings, draft: OrganizationSettings): SettingsPatch {
  const patch: SettingsPatch = {}
  for (const key of ['name', 'timezone', 'locale'] as const) {
    if (saved[key] !== draft[key]) Object.assign(patch, { [key]: draft[key] })
  }
  for (const group of ['attendance', 'preferences'] as const) {
    const changed = Object.fromEntries(Object.entries(draft[group]).filter(([key, value]) => saved[group][key as keyof (typeof saved)[typeof group]] !== value))
    if (Object.keys(changed).length > 0) Object.assign(patch, { [group]: changed })
  }
  return patch
}
