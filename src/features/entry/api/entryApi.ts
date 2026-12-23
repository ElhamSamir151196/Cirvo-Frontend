import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useOrganizationKey } from '@/features/organization/hooks/useCurrentMembership'
import { ApiError, apiClient } from '@/lib/api/client'
import type { ApiResponse } from '@/lib/api/types'

export interface EntryRequest {
  id: string
  status: 'pending' | 'approved' | 'denied'
  room: { id: string; name: string; slug: string }
}

/** Someone waiting to be let in: a member at a private room, or a guest of a link. */
export interface WaitingPerson {
  id: string
  kind: 'member' | 'guest'
  name: string
  room: string
  /** Guests are answered through their link. */
  link_id: string | null
  asked_at: string
}

export type EntryDecision = 'approve' | 'always' | 'deny'

const POLL_MS = 3_000
const WAITING_POLL_MS = 5_000

const keys = {
  waiting: (org: string) => ['org', org, 'entry-requests'] as const,
  mine: (org: string, id: string | null) => ['org', org, 'entry-requests', 'mine', id] as const,
}

export const entryApi = {
  ask: async (workspace: string, room: string) =>
    (await apiClient.post<ApiResponse<EntryRequest>>(`/workspaces/${workspace}/rooms/${room}/entry-requests`)).data.data,
  cancel: async (id: string) => {
    await apiClient.delete(`/entry-requests/${id}`)
  },
}

/** Nobody has to agree: the member may enter already. */
export const isEntryNotNeeded = (error: unknown) => error instanceof ApiError && error.code === 'entry_not_needed'

/** The answer to your own request. Asking for it also tells the office you are still waiting. */
export function useMyEntryRequest(id: string | null) {
  const org = useOrganizationKey()

  return useQuery({
    queryKey: keys.mine(org, id),
    enabled: id !== null,
    refetchInterval: (query) => (query.state.data && query.state.data.status !== 'pending' ? false : POLL_MS),
    // People look at another tab while they wait.
    refetchIntervalInBackground: true,
    queryFn: async () => (await apiClient.get<ApiResponse<EntryRequest>>(`/entry-requests/${id}`)).data.data,
  })
}

/** Everyone waiting right now, for the people who let them in. */
export function useWaitingPeople(enabled: boolean) {
  const org = useOrganizationKey()

  return useQuery({
    queryKey: keys.waiting(org),
    enabled,
    refetchInterval: WAITING_POLL_MS,
    refetchIntervalInBackground: true,
    queryFn: async () => (await apiClient.get<ApiResponse<WaitingPerson[]>>('/entry-requests')).data.data,
  })
}

export function useDecideEntry() {
  const org = useOrganizationKey()
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: async ({ person, decision }: { person: WaitingPerson; decision: EntryDecision }) => {
      const answer = decision === 'deny' ? 'deny' : 'approve'
      if (person.kind === 'guest') await apiClient.post(`/access-links/${person.link_id}/guests/${person.id}/${answer}`)
      else await apiClient.post(`/entry-requests/${person.id}/${answer}`, decision === 'always' ? { always: true } : {})
    },
    // Also after an error: another admin may have answered first.
    onSettled: () =>
      Promise.all([
        queryClient.invalidateQueries({ queryKey: keys.waiting(org), exact: true }),
        queryClient.invalidateQueries({ queryKey: ['org', org, 'access-links'] }),
      ]),
  })
}
