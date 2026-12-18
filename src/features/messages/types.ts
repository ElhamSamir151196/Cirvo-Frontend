export type ConversationKind = 'channel' | 'direct'
export type ChannelAudience = 'everyone' | 'mentors' | 'students'

/** A channel or a direct conversation, as listed for the signed-in member. */
export interface Conversation {
  id: string
  kind: ConversationKind
  /** Channel name, or the other member's name for a direct conversation. */
  name: string | null
  slug: string | null
  description: string | null
  audience: ChannelAudience | null
  team: { name: string; slug: string } | null
  is_default: boolean
  other: { id: string; name: string } | null
  last_seq: number
  last_read_seq: number
  unread_count: number
  last_message_at: string | null
}

export interface Message {
  id: string
  conversation_id: string
  seq: number
  body: string | null
  author: { id: string; name: string } | null
  client_id: string | null
  created_at: string
  edited_at: string | null
  deleted: boolean
  /** Client only: still being sent (optimistic), or the send failed. */
  pending?: 'sending' | 'failed'
}

export interface MessagePage {
  messages: Message[]
  hasMore: boolean
}

export interface Person {
  id: string
  name: string
  role: 'admin' | 'mentor' | 'student' | null
  team: string | null
}

export interface ChannelInput {
  name: string
  description: string
  audience: ChannelAudience
  team: string
}
