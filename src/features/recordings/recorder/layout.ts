export interface Rect {
  x: number
  y: number
  width: number
  height: number
}

export interface Layout {
  screen: Rect | null
  tiles: Rect[]
}

export const WIDTH = 1280
export const HEIGHT = 720
const GAP = 12
const COLUMN = 240
const RATIO = 16 / 9
/** People shown at once; the others are still heard. */
export const MAX_TILES = { withScreen: 4, alone: 16 } as const

/** Where everything goes in the recorded picture: a grid of people, or the shared screen with people beside it. */
export function layout(people: number, sharing: boolean): Layout {
  if (sharing) {
    const count = Math.min(people, MAX_TILES.withScreen)
    const height = COLUMN / RATIO
    return {
      screen: { x: GAP, y: GAP, width: WIDTH - COLUMN - 3 * GAP, height: HEIGHT - 2 * GAP },
      tiles: Array.from({ length: count }, (_, i) => ({ x: WIDTH - COLUMN - GAP, y: GAP + i * (height + GAP), width: COLUMN, height })),
    }
  }

  const count = Math.min(people, MAX_TILES.alone)
  if (count === 0) return { screen: null, tiles: [] }

  // The number of columns that makes the tiles largest.
  const width = (columns: number) => {
    const rows = Math.ceil(count / columns)
    return Math.min((WIDTH - GAP * (columns + 1)) / columns, ((HEIGHT - GAP * (rows + 1)) / rows) * RATIO)
  }
  const columns = Array.from({ length: count }, (_, i) => i + 1).reduce((best, option) => (width(option) > width(best) ? option : best), 1)
  const rows = Math.ceil(count / columns)
  const w = width(columns)
  const h = w / RATIO
  const top = (HEIGHT - rows * h - (rows - 1) * GAP) / 2

  return {
    screen: null,
    tiles: Array.from({ length: count }, (_, i) => {
      const row = Math.floor(i / columns)
      const inRow = Math.min(columns, count - row * columns)
      const left = (WIDTH - inRow * w - (inRow - 1) * GAP) / 2
      return { x: left + (i % columns) * (w + GAP), y: top + row * (h + GAP), width: w, height: h }
    }),
  }
}

/** The part of a `width`×`height` picture that fills `target` completely (like CSS object-fit: cover). */
export function cover(width: number, height: number, target: Rect): Rect {
  const scale = Math.max(target.width / width, target.height / height)
  const w = target.width / scale
  const h = target.height / scale
  return { x: (width - w) / 2, y: (height - h) / 2, width: w, height: h }
}

/** Where a whole picture fits inside `target` (object-fit: contain). */
export function contain(width: number, height: number, target: Rect): Rect {
  const scale = Math.min(target.width / width, target.height / height)
  const w = width * scale
  const h = height * scale
  return { x: target.x + (target.width - w) / 2, y: target.y + (target.height - h) / 2, width: w, height: h }
}
