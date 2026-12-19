import { useQueryClient } from '@tanstack/react-query'
import { useEffect, useMemo, useState, useSyncExternalStore } from 'react'
import { useOrganizationKey } from '@/features/organization/hooks/useCurrentMembership'
import { isOfficeUnavailable, officeKeys, requestTicket } from '../api/officeApi'
import type { WorldModel } from '../types'
import { Geometry } from '../world/geometry'
import { WorldConnection, type WorldState } from '../world/WorldConnection'

const idle: WorldState = { status: 'connecting', you: null, players: new Map(), version: null, media: null }
const noop = () => () => {}

/**
 * Opens the world connection for a workspace while the office page is shown, and leaves when it closes.
 * `restart()` connects again (after "Enter again" or "Use here").
 */
export function useWorldSession(workspace: string | undefined, world: WorldModel | undefined) {
  const org = useOrganizationKey()
  const queryClient = useQueryClient()
  const [generation, setGeneration] = useState(0)

  // A new connection per workspace (and per "Enter again"); it connects while the page is shown.
  const connection = useMemo(
    () =>
      workspace
        ? new WorldConnection({
            getTicket: () => requestTicket(workspace),
            isUnavailable: isOfficeUnavailable,
            onWorldUpdated: () => void queryClient.invalidateQueries({ queryKey: officeKeys.world(org, workspace) }),
          })
        : null,
    // `generation` is a deliberate dependency: bumping it creates a fresh connection.
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [workspace, org, queryClient, generation],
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
