import { useMutation } from '@tanstack/react-query'
import { useCallback, useEffect, useState } from 'react'
import { entryApi, isEntryNotNeeded, useMyEntryRequest } from '@/features/entry/api/entryApi'
import type { WorldModel, WorldRoom } from '../types'
import type { WorldConnection, WorldState } from '../world/WorldConnection'

/** `ask`: the room is locked, they may ask. `opening`: allowed, the door is being opened. */
export type EntryStep = 'ask' | 'waiting' | 'opening' | 'denied'

export interface RoomEntry {
  room: WorldRoom
  step: EntryStep
  asking: boolean
  error: unknown
  ask: () => void
  close: () => void
}

const RETRY_MS = 5_000

interface Input {
  workspace: string | undefined
  world: WorldModel | undefined
  connection: WorldConnection | null
  state: WorldState
  /** Walks into the room once it is open. */
  enter: (room: WorldRoom) => void
}

/**
 * Asking to enter a locked room without leaving the office: request, wait for an admin, then get a fresh
 * ticket for the world server and walk in.
 */
export function useRoomEntry({ workspace, world, connection, state, enter }: Input) {
  // `seen`: what the server had confirmed when we started, so an older answer doesn't count.
  const [target, setTarget] = useState<{ roomId: string; seen: WorldState['access'] } | null>(null)
  const [requestId, setRequestId] = useState<string | null>(null)
  const request = useMyEntryRequest(requestId)
  const { mutate, reset, isPending, error } = useMutation({
    mutationFn: ({ room }: { room: string }) => entryApi.ask(workspace ?? '', room),
    onSuccess: (entry) => setRequestId(entry.id),
  })

  const room = target ? world?.rooms.find((item) => item.id === target.roomId) : undefined
  // A request that is gone (404) can be asked again.
  const status = requestId && !request.isError ? (request.data?.status ?? 'pending') : null
  const allowed = !!room && (room.can_enter || status === 'approved' || isEntryNotNeeded(error))
  const confirmed = !!target && state.access !== target.seen && !!state.access?.includes(target.roomId)

  const { access } = state
  const open = useCallback(
    (roomId: string) => {
      if (status === 'pending' || status === 'approved') return
      reset()
      setRequestId(null)
      setTarget({ roomId, seen: access })
    },
    [status, access, reset],
  )

  /** Closes the panel, and stops asking when nobody answered yet. */
  const finish = useCallback(() => {
    if (requestId && status === 'pending') void entryApi.cancel(requestId).catch(() => {})
    setTarget(null)
    setRequestId(null)
    reset()
  }, [requestId, status, reset])

  // Walked into a locked room.
  useEffect(() => {
    if (!connection) return
    let last = connection.getState().locked
    const unsubscribe = connection.subscribe(() => {
      const { locked } = connection.getState()
      if (locked && locked !== last) open(locked)
      last = locked
    })
    return () => void unsubscribe()
  }, [connection, open])

  // Allowed: tell the world server, again until it answers (it may be reconnecting).
  useEffect(() => {
    if (!allowed || confirmed || !connection) return
    const refresh = () => void connection.refreshAccess()
    refresh()
    const timer = setInterval(refresh, RETRY_MS)
    return () => clearInterval(timer)
  }, [allowed, confirmed, connection])

  // The server and our map agree that the door is open.
  useEffect(() => {
    if (!confirmed || !room?.can_enter) return
    enter(room)
    // The door opened on the server, not here: there is no click to do this in.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    finish()
  }, [confirmed, room, enter, finish])

  const entry: RoomEntry | null = room
    ? {
        room,
        step: allowed ? 'opening' : status === 'pending' ? 'waiting' : status === 'denied' ? 'denied' : 'ask',
        asking: isPending,
        error: isEntryNotNeeded(error) ? null : error,
        ask: () => {
          setRequestId(null)
          mutate({ room: room.slug })
        },
        close: finish,
      }
    : null

  return { entry, open }
}
