import type { InfiniteData } from '@tanstack/react-query'
import type { Message, MessagePage } from '../types'

/** Cached thread of one conversation: pages newest first, each page oldest → newest. */
export type Thread = InfiniteData<MessagePage, unknown>

/** All messages of a thread, oldest → newest. */
export const flatten = (thread: Thread | undefined): Message[] => (thread ? [...thread.pages].reverse().flatMap((page) => page.messages) : [])

/**
 * Adds or replaces a message in a thread: a message with the same id, or the optimistic copy with the
 * same client id, is replaced in place; a new one is appended to the newest page.
 */
export function upsertMessage(thread: Thread | undefined, message: Message): Thread | undefined {
  if (!thread) return thread

  let found = false
  const pages = thread.pages.map((page) => ({
    ...page,
    messages: page.messages.map((item) => {
      if (item.id === message.id || (message.client_id && item.client_id === message.client_id)) {
        found = true
        return message
      }
      return item
    }),
  }))

  if (!found) {
    const [newest, ...older] = pages
    if (!newest) return { ...thread, pages: [{ messages: [message], hasMore: false }] }
    pages.splice(0, 1 + older.length, { ...newest, messages: [...newest.messages, message].sort((a, b) => order(a) - order(b)) }, ...older)
  }

  return { ...thread, pages }
}

/** Sent messages by sequence; optimistic ones (no sequence yet) after them. */
const order = (message: Message) => (message.pending ? Number.MAX_SAFE_INTEGER : message.seq)

/** Messages grouped by local day, for the date separators. */
export function byDay(messages: Message[], timeZone: string): { day: string; messages: Message[] }[] {
  const format = new Intl.DateTimeFormat('en-CA', { timeZone, year: 'numeric', month: '2-digit', day: '2-digit' })
  const groups: { day: string; messages: Message[] }[] = []

  for (const message of messages) {
    const day = format.format(new Date(message.created_at))
    const last = groups.at(-1)
    if (last?.day === day) last.messages.push(message)
    else groups.push({ day, messages: [message] })
  }

  return groups
}
