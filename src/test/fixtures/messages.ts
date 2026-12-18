import type { Conversation, Message } from '@/features/messages/types'

export const conversationFixture = (overrides: Partial<Conversation> = {}): Conversation => ({
  id: 'c-general',
  kind: 'channel',
  name: 'general',
  slug: 'general',
  description: null,
  audience: 'everyone',
  team: null,
  is_default: true,
  other: null,
  last_seq: 0,
  last_read_seq: 0,
  unread_count: 0,
  last_message_at: null,
  ...overrides,
})

export const messageFixture = (overrides: Partial<Message> = {}): Message => ({
  id: 'm1',
  conversation_id: 'c-general',
  seq: 1,
  body: 'Good evening everyone, Studio A is open for the standup.',
  author: { id: 'u-omar', name: 'Omar Haddad' },
  client_id: null,
  created_at: '2026-12-01T07:01:00Z',
  edited_at: null,
  deleted: false,
  ...overrides,
})
