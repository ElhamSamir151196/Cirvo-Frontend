import { useMemo, useState } from 'react'
import type { WorldState } from '../world/WorldConnection'

/** The chat of the room you are in: its messages, whether the panel is open, and how many you haven't seen. */
export function useRoomChat({ you, players, chat }: WorldState, allowed: boolean) {
  const [wanted, setWanted] = useState(false)
  const [seenAt, setSeenAt] = useState(0)
  const room = (you && players.get(you)?.room) || null

  const messages = useMemo(() => chat.filter((message) => message.room === room), [chat, room])
  const latest = messages.at(-1)?.at ?? 0
  const open = wanted && allowed && room !== null

  return {
    room,
    messages,
    open,
    unread: open ? 0 : messages.filter((message) => message.at > seenAt && message.from !== you).length,
    /** What was on screen counts as seen, when opening and when closing. */
    toggle: () => {
      setSeenAt(latest)
      setWanted(!open)
    },
  }
}
