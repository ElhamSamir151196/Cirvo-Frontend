/**
 * Shared geometry of the report charts. The width follows the container (measured), so text keeps its
 * size; 600 is used until it is measured.
 */
export const CHART = { width: 600, height: 220, left: 40, right: 8, top: 12, bottom: 26 } as const

export const plotWidthOf = (width: number) => Math.max(1, width - CHART.left - CHART.right)
export const plotHeight = CHART.height - CHART.top - CHART.bottom

/** A "nice" axis maximum (1, 2, 2.5 or 5 × 10ⁿ) at or above the data maximum. */
export const niceMax = (max: number) => {
  if (max <= 0) return 1
  const power = 10 ** Math.floor(Math.log10(max))

  return ([1, 2, 2.5, 5, 10].find((step) => step * power >= max) ?? 10) * power
}

/** y of a value on a 0…max axis. */
export const yOf = (value: number, max: number) => CHART.top + plotHeight - (value / max) * plotHeight

/** A bar with 4px rounded top corners standing on the baseline. */
export const barPath = (x: number, y: number, width: number, height: number) => {
  if (height <= 0) return ''
  const radius = Math.min(4, width / 2, height)

  return `M${x},${y + height}V${y + radius}Q${x},${y} ${x + radius},${y}H${x + width - radius}Q${x + width},${y} ${x + width},${y + radius}V${y + height}Z`
}

/** Validated (scripts/validate_palette.js, light surface) series colors close to the design. */
export const SERIES_COLORS = {
  scheduled: '#60a5fa',
  connected: '#4338ca',
  onTime: '#3b82f6',
  late: '#d97706',
  absent: '#9f1239',
  trend: '#3b82f6',
} as const
