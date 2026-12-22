import { useTranslation } from 'react-i18next'
import { Icon } from '@/components/ui/Icon'
import { useDrive } from '../api/recordingsApi'

/** Sidebar note for people who record: where recordings go. Hidden until a Drive is connected. */
export function DriveNavCard() {
  const { t } = useTranslation('recordings')
  const drive = useDrive()
  if (drive.data?.status !== 'connected') return null

  return (
    <div className="rounded-xl bg-slate-100 px-3 py-2.5 text-xs">
      <p className="flex items-center gap-2 font-semibold">
        <Icon name="cloud" className="size-4 text-brand-blue" />
        {t('nav.connected')}
      </p>
      <p className="mt-1 text-slate-500">{t('nav.body', { folder: drive.data.folder })}</p>
    </div>
  )
}
