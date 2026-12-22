import { describe, expect, it } from 'vitest'
import { contain, cover, HEIGHT, layout, WIDTH, type Rect } from './layout'

const inside = (rect: Rect) => rect.x >= 0 && rect.y >= 0 && rect.x + rect.width <= WIDTH + 0.01 && rect.y + rect.height <= HEIGHT + 0.01
const overlap = (a: Rect, b: Rect) => a.x < b.x + b.width - 0.01 && b.x < a.x + a.width - 0.01 && a.y < b.y + b.height - 0.01 && b.y < a.y + a.height - 0.01

describe('recording layout', () => {
  it.each([1, 2, 3, 4, 5, 7, 9, 16, 30])('fits %i people without overlaps, alone and beside a shared screen', (people) => {
    for (const sharing of [false, true]) {
      const { screen, tiles } = layout(people, sharing)
      const all = screen ? [screen, ...tiles] : tiles
      expect(tiles).toHaveLength(Math.min(people, sharing ? 4 : 16))
      expect(all.every(inside)).toBe(true)
      expect(all.some((a, i) => all.slice(i + 1).some((b) => overlap(a, b)))).toBe(false)
    }
  })

  it('crops cameras and never crops a shared screen', () => {
    const target = { x: 10, y: 20, width: 160, height: 90 }
    expect(cover(640, 480, target)).toEqual({ x: 0, y: 60, width: 640, height: 360 })
    expect(contain(900, 900, target)).toEqual({ x: 45, y: 20, width: 90, height: 90 })
  })
})
