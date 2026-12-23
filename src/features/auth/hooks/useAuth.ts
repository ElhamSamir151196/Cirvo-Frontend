import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { authApi, describeDevice } from '../api/authApi'
import { isSessionValid, useAuthStore } from '../store/authStore'
import type { LoginInput, RegisterCompanyInput, ResetPasswordInput } from '../types'

export const authKeys = {
  me: ['auth', 'me'] as const,
}

export function useLogin() {
  const signIn = useAuthStore((s) => s.signIn)

  return useMutation({
    mutationFn: (input: LoginInput) => authApi.login({ device_name: describeDevice(), ...input }),
    onSuccess: signIn,
  })
}

export function useRegisterCompany() {
  return useMutation({ mutationFn: (input: RegisterCompanyInput) => authApi.registerCompany(input) })
}

export function useForgotPassword() {
  return useMutation({ mutationFn: authApi.forgotPassword })
}

export function useResetPassword() {
  return useMutation({ mutationFn: (input: ResetPasswordInput) => authApi.resetPassword(input) })
}

/** Your own password. Other devices are signed out by the API. */
export function useChangePassword() {
  const setUser = useAuthStore((s) => s.setUser)

  return useMutation({
    mutationFn: authApi.changePassword,
    onSuccess: () => {
      const { user } = useAuthStore.getState()
      if (user) setUser({ ...user, must_change_password: false })
    },
  })
}

/** Refreshes the user (roles/permissions may change while signed in). */
export function useMe() {
  const token = useAuthStore((s) => s.token)
  const setUser = useAuthStore((s) => s.setUser)

  return useQuery({
    queryKey: authKeys.me,
    enabled: token !== null,
    queryFn: async () => {
      const user = await authApi.me()
      setUser(user)
      return user
    },
    staleTime: 60_000,
  })
}

export function useLogout() {
  const signOut = useAuthStore((s) => s.signOut)
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: authApi.logout,
    // Sign out locally even if the network call fails.
    onSettled: () => {
      signOut()
      queryClient.clear()
    },
  })
}

export function useIsAuthenticated() {
  return useAuthStore((s) => isSessionValid(s))
}
