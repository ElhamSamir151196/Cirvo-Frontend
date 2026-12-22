import type { TFunction } from 'i18next'

/** "48 min", "1h 12m". */
export function formatLength(t: TFunction<'recordings'>, seconds: number | null): string {
  if (seconds === null) return '—'
  const minutes = Math.max(1, Math.round(seconds / 60))
  return minutes < 60 ? t('length.minutes', { minutes }) : t('length.hours', { hours: Math.floor(minutes / 60), minutes: minutes % 60 })
}

/** "612 MB", "1.1 GB". */
export function formatSize(language: string, bytes: number | null): string {
  if (bytes === null) return '—'
  const [value, unit] = bytes >= 1e9 ? [bytes / 1e9, 'gigabyte'] : bytes >= 1e6 ? [bytes / 1e6, 'megabyte'] : [bytes / 1e3, 'kilobyte']
  return new Intl.NumberFormat(language, { style: 'unit', unit, maximumFractionDigits: unit === 'gigabyte' ? 1 : 0 }).format(value)
}

export const percent = (uploaded: number, size: number | null) => (!size ? 0 : Math.min(100, Math.floor((uploaded / size) * 100)))
