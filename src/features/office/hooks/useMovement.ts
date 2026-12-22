import { useCallback, useEffect, useRef } from 'react'
import type { Direction } from '../types'
import type { Geometry } from '../world/geometry'
import type { WorldConnection } from '../world/WorldConnection'

/** A step every STEP_MS while walking (the server allows one per 100 ms after a short burst). */
export const STEP_MS = 130

const KEYS: Record<string, Direction> = {
  ArrowUp: 'up',
  ArrowDown: 'down',
  ArrowLeft: 'left',
  ArrowRight: 'right',
  w: 'up',
  s: 'down',
  a: 'left',
  d: 'right',
  W: 'up',
  S: 'down',
  A: 'left',
  D: 'right',
}

const typing = (target: EventTarget | null) =>
  target instanceof HTMLElement && (target.isContentEditable || !!target.closest('dialog') || ['INPUT', 'TEXTAREA', 'SELECT'].includes(target.tagName))

/**
 * Walking: hold WASD / arrow keys (the last one pressed wins), or `walkTo` a tile to follow the shortest
 * path. A key press cancels a click walk. Keys are ignored while typing in a field or using a dialog.
 */
export function useMovement(connection: WorldConnection | null, geometry: Geometry | null, enabled: boolean) {
  const held = useRef<Direction[]>([])
  const route = useRef<Direction[]>([])
  /** A key pressed and released between two steps still counts once. */
  const tapped = useRef<Direction | null>(null)
  const timer = useRef<ReturnType<typeof setInterval> | null>(null)
  const walk = useRef<((steps: Direction[]) => void) | null>(null)

  useEffect(() => {
    if (!connection || !enabled) return

    const tick = () => {
      const key = held.current.at(-1) ?? tapped.current
      tapped.current = null
      if (key) {
        route.current = []
        connection.move(key)
        return
      }
      const next = route.current.shift()
      if (!next || !connection.move(next)) route.current = []
      if (route.current.length === 0 && held.current.length === 0) stop()
    }
    const start = () => {
      if (timer.current) return
      tick()
      timer.current = setInterval(tick, STEP_MS)
    }
    const stop = () => {
      if (timer.current) clearInterval(timer.current)
      timer.current = null
    }

    const onKeyDown = (event: KeyboardEvent) => {
      const dir = KEYS[event.key]
      if (!dir || event.ctrlKey || event.metaKey || event.altKey || typing(event.target)) return
      event.preventDefault()
      if (event.repeat) return
      held.current = [...held.current.filter((item) => item !== dir), dir]
      if (timer.current) tapped.current = dir
      start()
    }
    const onKeyUp = (event: KeyboardEvent) => {
      const dir = KEYS[event.key]
      if (dir) held.current = held.current.filter((item) => item !== dir)
    }
    const onBlur = () => {
      held.current = []
    }

    walk.current = (steps) => {
      route.current = steps
      if (steps.length) start()
    }
    window.addEventListener('keydown', onKeyDown)
    window.addEventListener('keyup', onKeyUp)
    window.addEventListener('blur', onBlur)
    return () => {
      walk.current = null
      window.removeEventListener('keydown', onKeyDown)
      window.removeEventListener('keyup', onKeyUp)
      window.removeEventListener('blur', onBlur)
      stop()
      held.current = []
      route.current = []
      tapped.current = null
    }
  }, [connection, enabled])

  /** Walks to a tile along the shortest path; false when it can't be reached. */
  return useCallback(
    (x: number, y: number): boolean => {
      const me = connection?.me
      if (!me || !geometry || !walk.current) return false
      const steps = geometry.path(me, { x, y })
      if (!steps) return false
      walk.current(steps)
      return true
    },
    [connection, geometry],
  )
}
