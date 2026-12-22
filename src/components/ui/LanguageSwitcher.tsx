import { useTranslation } from 'react-i18next'
import { SUPPORTED_LANGUAGES } from '@/i18n'
import { cn } from '@/lib/utils/cn'

const SHORT = { en: 'EN', ar: 'ع' } as const

/** EN | ع: both languages in view, one press to change. */
export function LanguageSwitcher() {
  const { t, i18n } = useTranslation()

  return (
    <div role="group" aria-label={t('language.label')} className="inline-flex h-9 items-center rounded-lg bg-slate-100 p-1">
      {SUPPORTED_LANGUAGES.map((language) => {
        const active = i18n.resolvedLanguage === language
        return (
          <button
            key={language}
            type="button"
            lang={language}
            aria-label={t(`language.${language}`)}
            title={t(`language.${language}`)}
            aria-pressed={active}
            onClick={() => void i18n.changeLanguage(language)}
            className={cn(
              'inline-flex h-7 min-w-8 items-center justify-center rounded-md px-2 text-xs font-semibold transition focus-visible:outline-2 focus-visible:outline-brand-purple',
              active ? 'bg-white text-brand-600 shadow-sm' : 'text-slate-500 hover:text-slate-900',
            )}
          >
            {SHORT[language]}
          </button>
        )
      })}
    </div>
  )
}
