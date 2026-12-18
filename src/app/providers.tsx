import { QueryClientProvider } from '@tanstack/react-query'
import { useState, type ReactNode } from 'react'
import '@/i18n'
// Wires the API client to the signed-in session (token, 401 handling).
import '@/features/auth/store/authStore'
import '@/features/organization/store/organizationStore'
import { createQueryClient } from './queryClient'

/** Every global provider lives here so tests can reuse it. */
export function AppProviders({ children }: { children: ReactNode }) {
  const [queryClient] = useState(createQueryClient)

  return <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>
}
