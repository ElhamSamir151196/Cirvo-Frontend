import { useQueryClient } from '@tanstack/react-query'
import { useEffect } from 'react'
import { useAuthStore } from '@/features/auth/store/authStore'
import { useOrganizationKey } from '@/features/organization/hooks/useCurrentMembership'
import { messageKeys } from '../api/messagesApi'
import type { Message } from '../types'
import { upsertMessage, type Thread } from '../utils/thread'
import { echoFor } from './echo'

/**
 * Listens to every listed conversation and to the member's own channel: new and changed messages go
 * straight into the cached threads, and the list (unread counts) refreshes. Does nothing without Reverb.
 */
export function useMessagesRealtime(conversationIds: string[]) {
  const queryClient = useQueryClient()
  const org = useOrganizationKey()
  const token = useAuthStore((state) => state.token)
  const userId = useAuthStore((state) => state.user?.id)
  const ids = conversationIds.join(',')

  useEffect(() => {
    const echo = token ? echoFor(token, org) : null
    if (!echo || !userId) return

    const refreshList = () => {
      void queryClient.invalidateQueries({ queryKey: messageKeys.conversations(org) })
      void queryClient.invalidateQueries({ queryKey: messageKeys.unread(org) })
    }
    const apply = ({ message }: { message: Message }) => {
      queryClient.setQueryData<Thread>(messageKeys.thread(org, message.conversation_id), (thread) => upsertMessage(thread, message))
      refreshList()
    }

    const names = ids ? ids.split(',').map((id) => `conversations.${id}`) : []
    for (const name of names) {
      echo.private(name).listen('.message.sent', apply).listen('.message.updated', apply)
    }
    echo.private(`users.${userId}`).listen('.conversation.started', refreshList)

    return () => {
      for (const name of names) echo.leave(name)
      echo.leave(`users.${userId}`)
    }
  }, [ids, org, queryClient, token, userId])
}
