import { useTranslation } from 'react-i18next'
import { Icon } from '@/components/ui/Icon'
import { cn } from '@/lib/utils/cn'
import type { PlayerStatus } from '../types'

/** Bottom bar of the office: leave, status, and the media controls that arrive with audio and video. */
export function ControlBar({ status, onStatus, onLeave }: { status: PlayerStatus; onStatus: (status: PlayerStatus) => void; onLeave: () => void }) {
  const { t } = useTranslation('office')
  const media = [
    { icon: 'mic' as const, label: t('controls.microphone') },
    { icon: 'video' as const, label: t('controls.camera') },
    { icon: 'screen' as const, label: t('controls.screen') },
  ]

  return (
    <div className="absolute bottom-4 left-1/2 flex -translate-x-1/2 items-center gap-2 rounded-xl bg-slate-900/85 p-2 text-white shadow-lg backdrop-blur" role="toolbar" aria-label={t('controls.label')}>
      <button type="button" onClick={onLeave} className="inline-flex h-9 items-center gap-2 rounded-lg bg-red-500 px-3 text-sm font-medium hover:bg-red-600">
        <Icon name="leave" className="size-4 rtl:rotate-180" />
        {t('controls.leave')}
      </button>
      {media.map((item) => (
        <button key={item.icon} type="button" disabled aria-label={item.label} title={t('controls.mediaSoon')} className="inline-flex size-9 items-center justify-center rounded-lg text-white/40">
          <Icon name={item.icon} className="size-4" />
        </button>
      ))}
      <button
        type="button"
        onClick={() => onStatus(status === 'busy' ? 'available' : 'busy')}
        aria-pressed={status === 'busy'}
        className={cn('inline-flex h-9 items-center gap-2 rounded-lg px-3 text-xs font-medium', status === 'busy' ? 'bg-red-500/20 text-red-200' : 'bg-white/10 text-white')}
      >
        <span className={cn('size-2 rounded-full', status === 'busy' ? 'bg-red-500' : 'bg-green-500')} aria-hidden="true" />
        {t(`status.${status}`)}
      </button>
    </div>
  )
}
