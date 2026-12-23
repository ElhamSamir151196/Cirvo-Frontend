import { apiClient } from '@/lib/api/client'
import type { ApiResponse } from '@/lib/api/types'
import type { ChangePasswordForm } from '../schemas'
import type { AccessToken, AuthUser, LoginInput, OrganizationSummary, RegisterCompanyInput, ResetPasswordInput } from '../types'

/** Thin wrappers over /api/v1/auth/*. They return the unwrapped `data` (or the full envelope when the message matters). */
export const authApi = {
  login: async (input: LoginInput) => (await apiClient.post<ApiResponse<AccessToken>>('/auth/login', input)).data.data,

  registerCompany: async (input: RegisterCompanyInput) =>
    (await apiClient.post<ApiResponse<OrganizationSummary>>('/auth/register-company', input)).data,

  me: async () => (await apiClient.get<ApiResponse<AuthUser>>('/auth/me')).data.data,

  logout: async () => {
    await apiClient.post('/auth/logout')
  },

  forgotPassword: async (input: { phone: string; country_code: string }) =>
    (await apiClient.post<ApiResponse<{ resend_in: number }>>('/auth/password/forgot', input)).data.data,

  resetPassword: async (input: ResetPasswordInput) => (await apiClient.post<ApiResponse<null>>('/auth/password/reset', input)).data,

  changePassword: async (input: ChangePasswordForm) => (await apiClient.put<ApiResponse<{ revoked: number }>>('/auth/password', input)).data.data,
}

/** Readable device label for the "active sessions" list, e.g. "Chrome on Windows". */
export function describeDevice(userAgent: string = navigator.userAgent): string {
  const browser = /Edg\//.test(userAgent)
    ? 'Edge'
    : /Chrome\//.test(userAgent)
      ? 'Chrome'
      : /Firefox\//.test(userAgent)
        ? 'Firefox'
        : /Safari\//.test(userAgent)
          ? 'Safari'
          : 'Browser'
  const os = /Windows/.test(userAgent)
    ? 'Windows'
    : /Android/.test(userAgent)
      ? 'Android'
      : /iPhone|iPad/.test(userAgent)
        ? 'iOS'
        : /Mac OS X/.test(userAgent)
          ? 'macOS'
          : /Linux/.test(userAgent)
            ? 'Linux'
            : 'Unknown OS'

  return `${browser} on ${os}`
}
