import { useEffect } from 'react'
import type { WorldConnection } from '../world/WorldConnection'

export const IDLE_MS = 5 * 60_000

const EVENTS = ['keydown', 'pointerdown', 'pointermove', 'wheel', 'touchstart'] as const

/** Tells the world server when there has been no keyboard / mouse / touch activity for IDLE_MS. */
export function useIdle(connection: WorldConnection | null, idleMs = IDLE_MS) {
  useEffect(() => {
    if (!connection) return
    let timer = setTimeout(() => connection.setIdle(true), idleMs)

    const active = () => {
      clearTimeout(timer)
      connection.setIdle(false)
      timer = setTimeout(() => connection.setIdle(true), idleMs)
    }
    EVENTS.forEach((name) => window.addEventListener(name, active, { passive: true }))

    return () => {
      clearTimeout(timer)
      EVENTS.forEach((name) => window.removeEventListener(name, active))
    }
  }, [connection, idleMs])
}
