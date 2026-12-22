import { useEffect, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Icon } from '@/components/ui/Icon'
import type { ParticipantView, TrackLike } from '../media/MediaSession'
import { TrackElement } from './MediaTile'

/** Someone else's screen over the map, with a full screen button for reading small text. */
export function SharedScreen({ presenter, track }: { presenter: ParticipantView; track: TrackLike }) {
  const { t } = useTranslation('office')
  const root = useRef<HTMLElement>(null)
  const [full, setFull] = useState(false)

  useEffect(() => {
    const onChange = () => setFull(!!root.current && document.fullscreenElement === root.current)
    document.addEventListener('fullscreenchange', onChange)
    return () => document.removeEventListener('fullscreenchange', onChange)
  }, [])

  const toggle = () => void (full ? document.exitFullscreen() : root.current?.requestFullscreen())?.catch(() => undefined)

  return (
    <figure ref={root} className="flex min-h-24 w-full flex-col overflow-hidden rounded-xl bg-black shadow-lg ring-1 ring-white/10" data-testid="screen-share">
      <TrackElement track={track} kind="video" className={full ? 'min-h-0 w-full flex-1 object-contain' : 'max-h-[40vh] min-h-0 w-full object-contain'} />
      <figcaption className="flex shrink-0 items-center gap-3 bg-slate-900/90 px-3 py-1 text-xs text-white">
        <span className="min-w-0 truncate">{t('media.sharing', { name: presenter.name })}</span>
        {/* Phones that can't show an element full screen don't get the button. */}
        {document.fullscreenEnabled && (
          <button type="button" onClick={toggle} className="ms-auto inline-flex shrink-0 items-center gap-1.5 rounded-md bg-white/10 px-2 py-1 font-medium hover:bg-white/20">
            <Icon name={full ? 'shrink' : 'expand'} className="size-3.5" />
            {t(full ? 'media.exitFullScreen' : 'media.fullScreen')}
          </button>
        )}
      </figcaption>
    </figure>
  )
}

/**
 * What the presenter sees. Not the picture itself: when the whole screen is shared it would show this page,
 * which shows the picture, and so on without end.
 */
export function SharingNote({ onStop }: { onStop: () => void }) {
  const { t } = useTranslation('office')

  return (
    <div className="flex max-w-full shrink-0 items-center gap-3 rounded-xl bg-slate-900/85 px-3 py-2 text-sm text-white shadow-lg backdrop-blur" data-testid="sharing-note">
      <Icon name="screen" className="size-4 shrink-0 text-green-300" />
      <p className="min-w-0 truncate font-medium">{t('media.youShare')}</p>
      <button type="button" onClick={onStop} className="shrink-0 rounded-lg bg-red-500 px-2.5 py-1 text-xs font-medium hover:bg-red-600">
        {t('media.stopSharing')}
      </button>
    </div>
  )
}
