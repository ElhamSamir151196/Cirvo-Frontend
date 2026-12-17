import i18n from 'i18next'
import LanguageDetector from 'i18next-browser-languagedetector'
import { initReactI18next } from 'react-i18next'
import arCommon from './locales/ar/common.json'
import enCommon from './locales/en/common.json'

export const SUPPORTED_LANGUAGES = ['en', 'ar'] as const
export type Language = (typeof SUPPORTED_LANGUAGES)[number]

const RTL_LANGUAGES: readonly Language[] = ['ar']

export const isRtl = (language: string) => RTL_LANGUAGES.includes(language as Language)

/** Keep <html lang dir> in sync so Tailwind logical utilities (ms-*, pe-*, …) flip for Arabic. */
export const applyDocumentDirection = (language: string) => {
  document.documentElement.lang = language
  document.documentElement.dir = isRtl(language) ? 'rtl' : 'ltr'
}

void i18n
  .use(LanguageDetector)
  .use(initReactI18next)
  .init({
    resources: {
      en: { common: enCommon },
      ar: { common: arCommon },
    },
    defaultNS: 'common',
    fallbackLng: 'en',
    supportedLngs: SUPPORTED_LANGUAGES,
    interpolation: { escapeValue: false },
    detection: {
      order: ['localStorage', 'navigator'],
      lookupLocalStorage: 'cirvo.language',
      caches: ['localStorage'],
    },
  })

applyDocumentDirection(i18n.resolvedLanguage ?? 'en')
i18n.on('languageChanged', applyDocumentDirection)

export default i18n
