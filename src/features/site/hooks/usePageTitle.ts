import { useEffect } from 'react'
import { useTranslation } from 'react-i18next'

/** Browser tab title for a public page: "Pricing · Cirvo", or "Cirvo" on the home page. */
export function usePageTitle(navKey?: string) {
  const { t, i18n } = useTranslation('site')
  const label = navKey ? t(`nav.${navKey}`) : null

  useEffect(() => {
    const previous = document.title
    document.title = label ? `${label} · Cirvo` : 'Cirvo'
    return () => {
      document.title = previous
    }
  }, [label, i18n.resolvedLanguage])
}
