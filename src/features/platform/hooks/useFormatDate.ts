import { useTranslation } from 'react-i18next'

/** Dates in the reader's language; "—" when there is none. */
export function useFormatDate() {
  const { i18n } = useTranslation()

  return (iso: string | null | undefined, withTime = false) =>
    iso ? new Intl.DateTimeFormat(i18n.resolvedLanguage, { dateStyle: 'medium', ...(withTime ? { timeStyle: 'short' } : {}) }).format(new Date(iso)) : '—'
}
