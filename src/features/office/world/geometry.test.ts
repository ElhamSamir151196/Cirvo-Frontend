import { describe, expect, it } from 'vitest'
import { worldFixture } from '@/test/fixtures/office'
import { Geometry, STEPS } from './geometry'

describe('office geometry', () => {
  const geometry = new Geometry(worldFixture())

  it('knows walls, rooms and where you may stand', () => {
    expect(geometry.isBlocked(0, 0)).toBe(true)
    expect(geometry.isBlocked(-1, 3)).toBe(true)
    expect(geometry.roomAt(2, 1)?.name).toBe('Studio A')
    expect(geometry.canStand(2, 1)).toBe(true)
    // The board room is private for this member.
    expect(geometry.canStand(6, 1)).toBe(false)
    expect(geometry.canStand(8, 1)).toBe(true)
  })

  it('finds the shortest walk around walls and locked rooms', () => {
    expect(geometry.path({ x: 4, y: 3 }, { x: 4, y: 3 })).toEqual([])
    const path = geometry.path({ x: 4, y: 3 }, { x: 2, y: 2 })!
    expect(path).toHaveLength(3)
    const end = path.reduce((at, dir) => ({ x: at.x + STEPS[dir].x, y: at.y + STEPS[dir].y }), { x: 4, y: 3 })
    expect(end).toEqual({ x: 2, y: 2 })
    // (8,1) is only reachable through the locked board room → no path.
    expect(geometry.path({ x: 4, y: 3 }, { x: 8, y: 1 })).toBeNull()
    expect(geometry.path({ x: 4, y: 3 }, { x: 0, y: 0 })).toBeNull()
    expect(geometry.path({ x: 4, y: 3 }, { x: 6, y: 1 })).toBeNull()
  })
})
