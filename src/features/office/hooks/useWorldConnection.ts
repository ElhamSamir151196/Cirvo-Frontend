import { useEffect, useMemo, useState, useSyncExternalStore } from 'react'
import type { WorldModel, WorldTicket } from '../types'
import { Geometry } from '../world/geometry'
import { WorldConnection, type WorldState } from '../world/WorldConnection'

/** How someone gets into the office: members with their account, guests with their guest token. Keep it stable (useMemo). */
export interface WorldSource {
  getTicket: () => Promise<WorldTicket>
  isUnavailable: (error: unknown) => boolean
  onWorldUpdated: () => void
}

const idle: WorldState = { status: 'connecting', you: null, players: new Map(), version: null, media: null }
const noop = () => () => {}

/**
 * Opens the world connection while the office is shown, and leaves when it closes.
 * `restart()` connects again (after "Enter again" or "Use here").
 */
export function useWorldConnection(source: WorldSource | null, world: WorldModel | undefined) {
  const [generation, setGeneration] = useState(0)

  const connection = useMemo(
    () => (source ? new WorldConnection(source) : null),
    // `generation` is a deliberate dependency: bumping it creates a fresh connection.
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [source, generation],
  )

  useEffect(() => {
    if (!connection) return
    void connection.connect()
    return () => connection.leave()
  }, [connection])

  const geometry = useMemo(() => (world ? new Geometry(world) : null), [world])
  useEffect(() => {
    if (connection && geometry) connection.setGeometry(geometry)
  }, [connection, geometry])

  const state = useSyncExternalStore(connection?.subscribe ?? noop, connection?.getState ?? (() => idle))

  return { connection, state, geometry, restart: () => setGeneration((value) => value + 1) }
}
