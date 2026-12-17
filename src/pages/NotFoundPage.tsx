import { useTranslation } from 'react-i18next'
import { Link } from 'react-router'

export function NotFoundPage() {
  const { t } = useTranslation()

  return (
    <div className="mx-auto mt-24 max-w-md text-center">
      <h1 className="text-2xl font-bold">{t('errors.notFoundTitle')}</h1>
      <p className="mt-2 text-slate-600">{t('errors.notFoundBody')}</p>
      <Link className="mt-6 inline-block font-medium text-indigo-700 underline" to="/">
        {t('errors.backHome')}
      </Link>
    </div>
  )
}
