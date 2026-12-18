import type { Direction, WorldModel, WorldRoom } from '../types'

export const STEPS: Record<Direction, { x: number; y: number }> = {
  up: { x: 0, y: -1 },
  down: { x: 0, y: 1 },
  left: { x: -1, y: 0 },
  right: { x: 1, y: 0 },
}

/**
 * Client-side copy of the world server's rules, used to predict our own steps, plan click-to-move
 * paths and draw the map. The server still decides; a wrong guess is corrected by `rejected`.
 */
export class Geometry {
  readonly world: WorldModel
  private readonly rooms: (WorldRoom | null)[]

  constructor(world: WorldModel) {
    this.world = world
    this.rooms = new Array<WorldRoom | null>(world.width * world.height).fill(null)
    for (const room of world.rooms) {
      for (let y = room.area.y; y < room.area.y + room.area.height; y++) {
        for (let x = room.area.x; x < room.area.x + room.area.width; x++) {
          if (this.inside(x, y)) this.rooms[y * world.width + x] = room
        }
      }
    }
  }

  inside(x: number, y: number) {
    return x >= 0 && y >= 0 && x < this.world.width && y < this.world.height
  }

  isBlocked(x: number, y: number) {
    return !this.inside(x, y) || this.world.collision[y]?.[x] !== '.'
  }

  roomAt(x: number, y: number): WorldRoom | null {
    return this.inside(x, y) ? (this.rooms[y * this.world.width + x] ?? null) : null
  }

  canStand(x: number, y: number) {
    if (this.isBlocked(x, y)) return false
    const room = this.roomAt(x, y)
    return room === null || room.can_enter
  }

  /** Shortest walk (4 directions) to a tile, or null when it can't be reached. */
  path(from: { x: number; y: number }, to: { x: number; y: number }, maxTiles = 4000): Direction[] | null {
    if (!this.canStand(to.x, to.y)) return null
    if (from.x === to.x && from.y === to.y) return []

    const width = this.world.width
    const index = (x: number, y: number) => y * width + x
    const previous = new Map<number, { from: number; dir: Direction }>()
    const start = index(from.x, from.y)
    const goal = index(to.x, to.y)
    const queue = [start]
    const seen = new Set([start])

    for (let i = 0; i < queue.length && seen.size < maxTiles; i++) {
      const current = queue[i]!
      const cx = current % width
      const cy = Math.floor(current / width)
      for (const dir of Object.keys(STEPS) as Direction[]) {
        const nx = cx + STEPS[dir].x
        const ny = cy + STEPS[dir].y
        const next = index(nx, ny)
        if (seen.has(next) || !this.canStand(nx, ny)) continue
        seen.add(next)
        previous.set(next, { from: current, dir })
        if (next === goal) return walkBack(previous, start, goal)
        queue.push(next)
      }
    }

    return null
  }
}

function walkBack(previous: Map<number, { from: number; dir: Direction }>, start: number, goal: number): Direction[] {
  const steps: Direction[] = []
  for (let at = goal; at !== start; ) {
    const link = previous.get(at)!
    steps.push(link.dir)
    at = link.from
  }
  return steps.reverse()
}
