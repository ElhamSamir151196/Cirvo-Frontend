import { useEffect, useRef, useState, type ReactNode } from 'react'
import { cn } from '@/lib/utils/cn'
import { CHART, barPath, niceMax, plotHeight, plotWidthOf, yOf } from './chartScale'

export interface ChartSeries {
  key: string
  label: string
  color: string
}

interface Bucket {
  label: string
  /** Long label for the tooltip and the table ("Mar 20 – Mar 26"). */
  title: string
  values: Record<string, number | null>
}

interface ChartProps {
  buckets: Bucket[]
  series: ChartSeries[]
  format: (value: number) => string
  /** Accessible name of the chart (also the caption of its data table). */
  label: string
  className?: string
}

/** Legend for two or more series; identity is never carried by color alone. */
function Legend({ series }: { series: ChartSeries[] }) {
  if (series.length < 2) return null

  return (
    <ul className="flex flex-wrap gap-x-4 gap-y-1 text-xs text-slate-600">
      {series.map((item) => (
        <li key={item.key} className="flex items-center gap-1.5">
          <span className="size-2.5 rounded-sm" style={{ backgroundColor: item.color }} aria-hidden="true" />
          {item.label}
        </li>
      ))}
    </ul>
  )
}

/** The numbers behind a chart, for screen readers. A table ignores the 1px sr-only size, so a wrapper clips it. */
function DataTable({ buckets, series, format, label }: ChartProps) {
  return (
    <div className="sr-only">
      <table>
        <caption>{label}</caption>
        <thead>
          <tr>
            <th scope="col" />
            {series.map((item) => (
              <th key={item.key} scope="col">
                {item.label}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {buckets.map((bucket) => (
            <tr key={bucket.title}>
              <th scope="row">{bucket.title}</th>
              {series.map((item) => (
                <td key={item.key}>{bucket.values[item.key] == null ? '—' : format(bucket.values[item.key]!)}</td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}

/** Width of an element in CSS pixels, kept up to date. */
function useWidth() {
  const ref = useRef<HTMLDivElement>(null)
  const [width, setWidth] = useState<number>(CHART.width)

  useEffect(() => {
    const element = ref.current
    if (!element || typeof ResizeObserver === 'undefined') return
    const observer = new ResizeObserver(([entry]) => entry && entry.contentRect.width > 0 && setWidth(Math.round(entry.contentRect.width)))
    observer.observe(element)

    return () => observer.disconnect()
  }, [])

  return [ref, width] as const
}

/** Frame shared by the charts: y grid with labels, x labels, hover columns and the tooltip. */
function Frame({ buckets, series, format, label, className, max, children }: ChartProps & { max: number; children: (step: number) => ReactNode }) {
  const [hover, setHover] = useState<number | null>(null)
  const [ref, width] = useWidth()
  const step = plotWidthOf(width) / Math.max(1, buckets.length)
  const ticks = [0, 0.25, 0.5, 0.75, 1].map((fraction) => fraction * max)
  // Keep x labels about 56px apart, always labelling the latest bucket.
  const labelEvery = Math.max(1, Math.ceil(56 / step))
  const hovered = hover === null ? null : buckets[hover]

  return (
    <div className={cn('relative space-y-2', className)}>
      <div ref={ref} className="relative" onMouseLeave={() => setHover(null)}>
        <svg viewBox={`0 0 ${width} ${CHART.height}`} width={width} height={CHART.height} className="block w-full" role="img" aria-label={label}>
          {ticks.map((tick) => (
            <g key={tick}>
              <line x1={CHART.left} x2={width - CHART.right} y1={yOf(tick, max)} y2={yOf(tick, max)} stroke="var(--color-slate-200)" strokeWidth={1} />
              <text x={CHART.left - 6} y={yOf(tick, max) + 4} textAnchor="end" fontSize={11} fill="var(--color-slate-500)">
                {format(tick)}
              </text>
            </g>
          ))}
          {children(step)}
          {buckets.map((bucket, index) =>
            (buckets.length - 1 - index) % labelEvery === 0 ? (
              <text key={bucket.title} x={CHART.left + step * index + step / 2} y={CHART.height - 8} textAnchor="middle" fontSize={11} fill="var(--color-slate-500)">
                {bucket.label}
              </text>
            ) : null,
          )}
          {hover !== null && <rect x={CHART.left + step * hover} y={CHART.top} width={step} height={plotHeight} fill="var(--color-slate-900)" opacity={0.04} pointerEvents="none" />}
          {buckets.map((bucket, index) => (
            <rect
              key={bucket.title}
              data-testid="chart-hit"
              x={CHART.left + step * index}
              y={CHART.top}
              width={step}
              height={plotHeight}
              fill="transparent"
              onMouseEnter={() => setHover(index)}
            />
          ))}
        </svg>

        {hovered && hover !== null && (
          <div
            role="tooltip"
            className="pointer-events-none absolute top-2 z-10 min-w-36 -translate-x-1/2 rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs shadow-lg"
            style={{ left: `${Math.min(80, Math.max(20, ((CHART.left + step * hover + step / 2) / width) * 100))}%` }}
          >
            <p className="font-semibold text-slate-800">{hovered.title}</p>
            {series.map((item) => (
              <p key={item.key} className="mt-1 flex items-center justify-between gap-3 text-slate-600">
                <span className="flex items-center gap-1.5">
                  <span className="size-2 rounded-sm" style={{ backgroundColor: item.color }} aria-hidden="true" />
                  {item.label}
                </span>
                <span className="font-medium text-slate-900">{hovered.values[item.key] == null ? '—' : format(hovered.values[item.key]!)}</span>
              </p>
            ))}
          </div>
        )}
      </div>
      <Legend series={series} />
      <DataTable buckets={buckets} series={series} format={format} label={label} />
    </div>
  )
}

/** Side-by-side bars per bucket (e.g. scheduled vs connected hours). */
export function GroupedBarChart(props: ChartProps) {
  const max = niceMax(Math.max(0, ...props.buckets.flatMap((bucket) => props.series.map((item) => bucket.values[item.key] ?? 0))))

  return (
    <Frame {...props} max={max}>
      {(step) => {
        const gap = 2
        const groupWidth = Math.min(step * 0.6, 44)
        const barWidth = (groupWidth - gap * (props.series.length - 1)) / props.series.length

        return props.buckets.map((bucket, index) => {
          const start = CHART.left + step * index + (step - groupWidth) / 2

          return props.series.map((item, position) => {
            const value = bucket.values[item.key] ?? 0
            const y = yOf(value, max)

            return <path key={`${bucket.title}-${item.key}`} d={barPath(start + position * (barWidth + gap), y, barWidth, CHART.top + plotHeight - y)} fill={item.color} />
          })
        })
      }}
    </Frame>
  )
}

/** Stacked bars per bucket, 2px surface gap between segments (e.g. on time / late / absent). */
export function StackedBarChart(props: ChartProps) {
  const max = niceMax(Math.max(0, ...props.buckets.map((bucket) => props.series.reduce((sum, item) => sum + (bucket.values[item.key] ?? 0), 0))))

  return (
    <Frame {...props} max={max}>
      {(step) =>
        props.buckets.map((bucket, index) => {
          const width = Math.min(step * 0.6, 28)
          const x = CHART.left + step * index + (step - width) / 2
          let base = 0
          const segments = props.series.filter((item) => (bucket.values[item.key] ?? 0) > 0)

          return segments.map((item, position) => {
            const value = bucket.values[item.key] ?? 0
            const bottom = yOf(base, max)
            const top = yOf(base + value, max)
            base += value
            const isTop = position === segments.length - 1
            const height = Math.max(0, bottom - top - (position > 0 ? 2 : 0))

            return isTop ? (
              <path key={item.key} d={barPath(x, top, width, height)} fill={item.color} />
            ) : (
              <rect key={item.key} x={x} y={top} width={width} height={height} fill={item.color} />
            )
          })
        })
      }
    </Frame>
  )
}

/** One series as a 2px line over a soft area; gaps where there is no value. */
export function TrendChart(props: ChartProps) {
  const item = props.series[0]!
  const max = 100

  return (
    <Frame {...props} max={max}>
      {(step) => {
        const points = props.buckets.map((bucket, index) => ({ x: CHART.left + step * index + step / 2, value: bucket.values[item.key] }))
        const segments: { x: number; y: number }[][] = []
        points.forEach((point) => {
          if (point.value == null) {
            segments.push([])
            return
          }
          if (segments.length === 0) segments.push([])
          segments.at(-1)!.push({ x: point.x, y: yOf(point.value, max) })
        })
        const baseline = CHART.top + plotHeight

        return segments
          .filter((segment) => segment.length > 0)
          .map((segment, index) => {
            const line = segment.map((point, position) => `${position === 0 ? 'M' : 'L'}${point.x},${point.y}`).join('')
            const area = `${line}L${segment.at(-1)!.x},${baseline}L${segment[0]!.x},${baseline}Z`

            return (
              <g key={index}>
                <path d={area} fill={item.color} opacity={0.12} />
                <path d={line} fill="none" stroke={item.color} strokeWidth={2} strokeLinejoin="round" />
                {segment.map((point) => (
                  <circle key={point.x} cx={point.x} cy={point.y} r={segment.length === 1 ? 4 : 2.5} fill={item.color} stroke="#fff" strokeWidth={2} />
                ))}
              </g>
            )
          })
      }}
    </Frame>
  )
}
