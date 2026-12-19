import type { SVGProps } from 'react'

/** Small stroke icon set (24×24, currentColor) for the dashboard. Decorative by default (aria-hidden). */
const paths = {
  overview: 'M3 12l9-8 9 8M5 10v10h5v-6h4v6h5V10',
  office: 'M4 20V8l8-4 8 4v12M9 20v-5h6v5M8 11h.01M16 11h.01',
  message: 'M4 5h16v11H8l-4 4V5z',
  attendance: 'M9 11l2 2 4-4M5 4h14v16H5z',
  calendar: 'M4 6h16v14H4zM4 10h16M8 3v4M16 3v4',
  chart: 'M4 20V10M10 20V4M16 20v-7M22 20H2',
  users: 'M16 19v-1a4 4 0 00-4-4H6a4 4 0 00-4 4v1M9 10a3 3 0 100-6 3 3 0 000 6zM22 19v-1a4 4 0 00-3-3.9M16 4.1a3 3 0 010 5.8',
  student: 'M12 4l10 5-10 5L2 9l10-5zM6 11v5c3 2 9 2 12 0v-5',
  door: 'M5 21V4l9-2v19M14 4h5v17M11 12h.01M3 21h18',
  video: 'M3 7h12v10H3zM15 10l6-3v10l-6-3',
  link: 'M10 14a4 4 0 005.7 0l3-3a4 4 0 00-5.7-5.7l-1 1M14 10a4 4 0 00-5.7 0l-3 3a4 4 0 005.7 5.7l1-1',
  audit: 'M12 8v4l3 2M12 21a9 9 0 100-18 9 9 0 000 18z',
  billing: 'M3 6h18v12H3zM3 10h18M7 15h3',
  settings: 'M12 15a3 3 0 100-6 3 3 0 000 6zM19.4 15a1.6 1.6 0 00.3 1.8l.1.1a2 2 0 11-2.8 2.8l-.1-.1a1.6 1.6 0 00-2.7 1.1V21a2 2 0 11-4 0v-.1A1.6 1.6 0 007.4 19.4l-.1.1a2 2 0 11-2.8-2.8l.1-.1A1.6 1.6 0 003 13.9H3a2 2 0 110-4h.1A1.6 1.6 0 004.6 7.4l-.1-.1a2 2 0 112.8-2.8l.1.1A1.6 1.6 0 0010 3.1V3a2 2 0 114 0v.1a1.6 1.6 0 002.7 1.1l.1-.1a2 2 0 112.8 2.8l-.1.1a1.6 1.6 0 00-.3 1.8V9a1.6 1.6 0 001.5 1H21a2 2 0 110 4h-.1a1.6 1.6 0 00-1.5 1z',
  logout: 'M15 4h4v16h-4M10 8l-4 4 4 4M6 12h11',
  search: 'M11 18a7 7 0 100-14 7 7 0 000 14zM21 21l-5-5',
  plus: 'M12 5v14M5 12h14',
  chevron: 'M8 10l4 4 4-4',
  platform: 'M12 3l8 4v5c0 5-3.5 8-8 9-4.5-1-8-4-8-9V7l8-4z',
  more: 'M5 12h.01M12 12h.01M19 12h.01',
  close: 'M6 6l12 12M18 6L6 18',
  enter: 'M10 17l5-5-5-5M15 12H3M14 4h6v16h-6',
  mail: 'M3 6h18v12H3zM3 7l9 6 9-6',
  mic: 'M12 3a3 3 0 00-3 3v6a3 3 0 006 0V6a3 3 0 00-3-3zM5 11a7 7 0 0014 0M12 18v3',
  'mic-off': 'M12 3a3 3 0 00-3 3v6a3 3 0 006 0V6a3 3 0 00-3-3zM5 11a7 7 0 0014 0M12 18v3M3 3l18 18',
  'video-off': 'M3 7h12v10H3zM15 10l6-3v10l-6-3M3 3l18 18',
  speaker: 'M4 9h4l5-4v14l-5-4H4zM16 9a4 4 0 010 6M19 6a8 8 0 010 12',
  screen: 'M3 5h18v11H3zM8 21h8M12 16v5',
  lock: 'M6 11h12v9H6zM8 11V8a4 4 0 018 0v3',
  leave: 'M15 12H4M8 8l-4 4 4 4M14 4h6v16h-6',
} as const

export type IconName = keyof typeof paths

export function Icon({ name, className = 'size-4', ...props }: { name: IconName } & SVGProps<SVGSVGElement>) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.8}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      className={className}
      {...props}
    >
      <path d={paths[name]} />
    </svg>
  )
}
