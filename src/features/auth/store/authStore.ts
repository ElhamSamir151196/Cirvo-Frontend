import { create } from 'zustand'
import { createJSONStorage, persist } from 'zustand/middleware'
import { setTokenResolver, setUnauthorizedHandler } from '@/lib/api/client'
import type { AccessToken, AuthUser } from '../types'

interface AuthState {
  token: string | null
  expiresAt: string | null
  user: AuthUser | null
  /** They keep the password an admin gave them for now; asked again at the next sign-in. */
  passwordLater: boolean
  keepPassword: () => void
  signIn: (session: AccessToken) => void
  setUser: (user: AuthUser) => void
  signOut: () => void
}

export const AUTH_STORAGE_KEY = 'cirvo.auth'

/**
 * The signed-in session (Bearer token + user), persisted in localStorage so a reload keeps you signed in.
 * The API client reads the token from here; a 401 from the API clears it.
 */
export const useAuthStore = create<AuthState>()(
  persist(
    (set) => ({
      token: null,
      expiresAt: null,
      user: null,
      passwordLater: false,
      keepPassword: () => set({ passwordLater: true }),
      signIn: (session) => set({ token: session.token, expiresAt: session.expires_at, user: session.user, passwordLater: false }),
      setUser: (user) => set({ user }),
      signOut: () => set({ token: null, expiresAt: null, user: null, passwordLater: false }),
    }),
    {
      name: AUTH_STORAGE_KEY,
      storage: createJSONStorage(() => localStorage),
      partialize: ({ token, expiresAt, user, passwordLater }) => ({ token, expiresAt, user, passwordLater }),
    },
  ),
)

/** Offer to choose their own password: the account still has the one an admin made. */
export const offersFirstPassword = (state: Pick<AuthState, 'user' | 'passwordLater'>) => state.user?.must_change_password === true && !state.passwordLater

export const isSessionValid = (state: Pick<AuthState, 'token' | 'expiresAt'>, now = Date.now()) =>
  state.token !== null && (state.expiresAt === null || Date.parse(state.expiresAt) > now)

// Wire the API client to this store (runs once on import).
setTokenResolver(() => {
  const state = useAuthStore.getState()
  return isSessionValid(state) ? state.token : null
})
setUnauthorizedHandler(() => {
  if (useAuthStore.getState().token) useAuthStore.getState().signOut()
})
