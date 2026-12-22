import { useTranslation } from 'react-i18next'
import { Button } from '@/components/ui/Button'

/** Shown when a page crashes or part of the app can't be loaded. */
export function ErrorPage() {
  const { t } = useTranslation()

  return (
    <div role="alert" className="mx-auto mt-24 max-w-md px-6 text-center">
      <h1 className="text-2xl font-bold">{t('errors.crashTitle')}</h1>
      <p className="mt-2 text-slate-600">{t('errors.crashBody')}</p>
      <Button className="mt-6" onClick={() => window.location.reload()}>
        {t('errors.reload')}
      </Button>
    </div>
  )
}
