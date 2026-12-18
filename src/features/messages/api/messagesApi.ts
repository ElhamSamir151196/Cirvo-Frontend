import { useInfiniteQuery, useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useAuthStore } from '@/features/auth/store/authStore'
import { useOrganizationKey } from '@/features/organization/hooks/useCurrentMembership'
import { apiClient } from '@/lib/api/client'
import type { ApiResponse } from '@/lib/api/types'
import { realtimeEnabled } from '../realtime/echo'
import type { ChannelInput, Conversation, Message, MessagePage, Person } from '../types'
import { upsertMessage, type Thread } from '../utils/thread'

export const messageKeys = {
  all: (org: string) => ['org', org, 'messages'] as const,
  conversations: (org: string) => ['org', org, 'messages', 'conversations'] as const,
  unread: (org: string) => ['org', org, 'messages', 'unread'] as const,
  thread: (org: string, id: string) => ['org', org, 'messages', 'thread', id] as const,
  people: (org: string, search: string) => ['org', org, 'messages', 'people', search] as const,
}

/** Without realtime the lists poll; with it they only refresh as a safety net. */
const POLL_MS = realtimeEnabled ? 120_000 : 15_000
const THREAD_POLL_MS = realtimeEnabled ? false : 5_000
const PAGE_SIZE = 50

export function useConversations() {
  const org = useOrganizationKey()

  return useQuery({
    queryKey: messageKeys.conversations(org),
    refetchInterval: POLL_MS,
    queryFn: async () => (await apiClient.get<ApiResponse<Conversation[]>>('/messages/conversations')).data.data,
  })
}

/** Sidebar badge. */
export function useUnreadTotal(enabled: boolean) {
  const org = useOrganizationKey()

  return useQuery({
    queryKey: messageKeys.unread(org),
    enabled,
    refetchInterval: POLL_MS,
    queryFn: async () => (await apiClient.get<ApiResponse<{ unread_total: number }>>('/messages/unread')).data.data.unread_total,
  })
}

/** One conversation's messages, loaded newest first and paged backwards ("Load earlier messages"). */
export function useThread(conversationId: string | null) {
  const org = useOrganizationKey()

  return useInfiniteQuery({
    queryKey: messageKeys.thread(org, conversationId ?? 'none'),
    enabled: conversationId !== null,
    initialPageParam: undefined as number | undefined,
    refetchInterval: THREAD_POLL_MS,
    queryFn: async ({ pageParam }): Promise<MessagePage> => {
      const response = (
        await apiClient.get<ApiResponse<Message[]>>(`/messages/conversations/${conversationId}/messages`, {
          params: { limit: PAGE_SIZE, ...(pageParam ? { before: pageParam } : {}) },
        })
      ).data

      return { messages: response.data, hasMore: Boolean(response.meta?.has_more) }
    },
    getNextPageParam: (page) => (page.hasMore ? page.messages[0]?.seq : undefined),
  })
}

let clientSequence = 0
/** A client id for a new message (retries of the same message reuse it). */
export const newClientId = () => `${Date.now().toString(36)}-${(clientSequence += 1).toString(36)}-${Math.random().toString(36).slice(2, 8)}`

/** Sends with an optimistic copy; a retry reuses the same client id, so the server never stores it twice. */
export function useSendMessage(conversationId: string) {
  const org = useOrganizationKey()
  const queryClient = useQueryClient()
  const user = useAuthStore((state) => state.user)
  const key = messageKeys.thread(org, conversationId)

  return useMutation({
    mutationFn: async ({ body, clientId }: { body: string; clientId: string }) =>
      (await apiClient.post<ApiResponse<Message>>(`/messages/conversations/${conversationId}/messages`, { body, client_id: clientId })).data.data,
    onMutate: ({ body, clientId }) => {
      const optimistic: Message = {
        id: `pending-${clientId}`,
        conversation_id: conversationId,
        seq: 0,
        body,
        author: user ? { id: user.id, name: user.name } : null,
        client_id: clientId,
        created_at: new Date().toISOString(),
        edited_at: null,
        deleted: false,
        pending: 'sending',
      }
      queryClient.setQueryData<Thread>(key, (thread) => upsertMessage(thread, optimistic))
    },
    onSuccess: (message) => {
      queryClient.setQueryData<Thread>(key, (thread) => upsertMessage(thread, message))
      void queryClient.invalidateQueries({ queryKey: messageKeys.conversations(org) })
    },
    onError: (_error, { body, clientId }) => {
      queryClient.setQueryData<Thread>(key, (thread) =>
        upsertMessage(thread, {
          id: `pending-${clientId}`,
          conversation_id: conversationId,
          seq: 0,
          body,
          author: user ? { id: user.id, name: user.name } : null,
          client_id: clientId,
          created_at: new Date().toISOString(),
          edited_at: null,
          deleted: false,
          pending: 'failed',
        }),
      )
    },
  })
}


export function useChangeMessage(conversationId: string) {
  const org = useOrganizationKey()
  const queryClient = useQueryClient()
  const key = messageKeys.thread(org, conversationId)

  const apply = (message: Message) => queryClient.setQueryData<Thread>(key, (thread) => upsertMessage(thread, message))

  return {
    edit: useMutation({
      mutationFn: async ({ id, body }: { id: string; body: string }) => (await apiClient.patch<ApiResponse<Message>>(`/messages/${id}`, { body })).data.data,
      onSuccess: apply,
    }),
    remove: useMutation({
      mutationFn: async (id: string) => (await apiClient.delete<ApiResponse<Message>>(`/messages/${id}`)).data.data,
      onSuccess: apply,
    }),
  }
}

/** Marks a conversation read up to a message and clears its badge right away. */
export function useMarkRead() {
  const org = useOrganizationKey()
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: async ({ id, seq }: { id: string; seq: number }) => (await apiClient.post(`/messages/conversations/${id}/read`, { seq })).data,
    onMutate: ({ id, seq }) => {
      queryClient.setQueryData<Conversation[]>(messageKeys.conversations(org), (list) =>
        list?.map((item) => (item.id === id ? { ...item, unread_count: 0, last_read_seq: Math.max(item.last_read_seq, seq) } : item)),
      )
    },
    onSettled: () => void queryClient.invalidateQueries({ queryKey: messageKeys.unread(org) }),
  })
}

export function usePeople(search: string, enabled: boolean) {
  const org = useOrganizationKey()

  return useQuery({
    queryKey: messageKeys.people(org, search),
    enabled,
    placeholderData: (previous) => previous,
    queryFn: async () => (await apiClient.get<ApiResponse<Person[]>>('/messages/people', { params: search ? { search } : {} })).data.data,
  })
}

function useListMutation<TInput, TResult>(request: (input: TInput) => Promise<TResult>) {
  const org = useOrganizationKey()
  const queryClient = useQueryClient()

  return useMutation({ mutationFn: request, onSuccess: () => queryClient.invalidateQueries({ queryKey: messageKeys.conversations(org) }) })
}

export const useStartDirect = () =>
  useListMutation(async (userId: string) => (await apiClient.post<ApiResponse<Conversation>>('/messages/direct', { user_id: userId })).data.data)

const channelBody = (input: ChannelInput) => ({ name: input.name, description: input.description || null, audience: input.audience, team: input.team || null })

export const useCreateChannel = () =>
  useListMutation(async (input: ChannelInput) => (await apiClient.post<ApiResponse<Conversation>>('/messages/channels', channelBody(input))).data.data)

export const useUpdateChannel = () =>
  useListMutation(async ({ id, ...input }: ChannelInput & { id: string }) => (await apiClient.patch<ApiResponse<Conversation>>(`/messages/channels/${id}`, channelBody(input))).data.data)

export const useArchiveChannel = () => useListMutation(async (id: string) => (await apiClient.delete(`/messages/channels/${id}`)).data)
