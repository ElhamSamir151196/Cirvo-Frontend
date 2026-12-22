import { useEffect, useState, type SyntheticEvent } from 'react'
import { createPortal } from 'react-dom'
import { useTranslation } from 'react-i18next'
import { Icon, type IconName } from '@/components/ui/Icon'
import { cn } from '@/lib/utils/cn'
import type { ParticipantView, TrackLike } from '../media/MediaSession'
import type { RoomRecording } from '../types'
import { TrackElement } from './MediaTile'

interface SharedScreenProps {
  presenter: ParticipantView
  track: TrackLike
  /** Fills the office (the default); otherwise a small picture over the map. */
  large: boolean
  onLarge: (large: boolean) => void
  recording?: RoomRecording | null
}

/** Phones held upright: the picture is turned on its side, so it is as large as it gets even with auto-rotate off. */
const SIDEWAYS =
  'portrait:max-sm:inset-auto portrait:max-sm:top-1/2 portrait:max-sm:left-1/2 portrait:max-sm:h-[100dvw] portrait:max-sm:w-[100dvh] portrait:max-sm:-translate-x-1/2 portrait:max-sm:-translate-y-1/2 portrait:max-sm:rotate-90'

/** Someone else's screen: over the office, or over everything ("Full screen"). */
export function SharedScreen({ presenter, track, large, onLarge, recording }: SharedScreenProps) {
  const { t } = useTranslation('office')
  const [full, setFull] = useState(false)
  const [wide, setWide] = useState(true)

  useEffect(() => {
    if (!full) return
    // Hides the browser's own bars too, where that is possible; the picture covers the page either way.
    let entered = false
    let left = false
    const leave = () => void document.exitFullscreen?.().catch(() => undefined)
    document.documentElement.requestFullscreen?.().then(
      () => {
        entered = true
        if (left) leave()
      },
      () => undefined,
    )
    const onChange = () => !document.fullscreenElement && setFull(false)
    const onKey = (event: KeyboardEvent) => event.key === 'Escape' && setFull(false)
    document.addEventListener('fullscreenchange', onChange)
    window.addEventListener('keydown', onKey)
    return () => {
      left = true
      document.removeEventListener('fullscreenchange', onChange)
      window.removeEventListener('keydown', onKey)
      if (entered && document.fullscreenElement) leave()
    }
  }, [full])

  const measure = (event: SyntheticEvent<HTMLVideoElement>) => {
    const { videoWidth, videoHeight } = event.currentTarget
    if (videoWidth && videoHeight) setWide(videoWidth >= videoHeight)
  }

  const figure = (
    <figure
      className={cn(
        'flex flex-col overflow-hidden bg-black',
        full ? cn('absolute inset-0', wide && SIDEWAYS) : 'min-h-24 w-full rounded-xl shadow-lg ring-1 ring-white/10',
        !full && large && 'min-h-0 flex-1',
      )}
      data-testid="screen-share"
    >
      <TrackElement track={track} kind="video" onShape={measure} className={cn('min-h-0 w-full object-contain', full || large ? 'flex-1' : 'max-h-[40vh]')} />
      <figcaption className="flex shrink-0 items-center gap-2 bg-slate-900/90 px-3 py-1.5 text-xs text-white">
        {full && recording && (
          <span role="status" className="inline-flex shrink-0 items-center gap-1.5 rounded-full bg-red-600 px-2 py-0.5 font-semibold">
            <span className="size-1.5 animate-pulse rounded-full bg-white" aria-hidden="true" />
            {t('recording.by', { name: recording.name })}
          </span>
        )}
        <span className="me-auto min-w-0 truncate">{t('media.sharing', { name: presenter.name })}</span>
        {!full && <CaptionButton icon={large ? 'office' : 'screen'} label={t(large ? 'media.showOffice' : 'media.enlarge')} onClick={() => onLarge(!large)} />}
        <CaptionButton icon={full ? 'shrink' : 'expand'} label={t(full ? 'media.exitFullScreen' : 'media.fullScreen')} onClick={() => setFull(!full)} strong />
      </figcaption>
    </figure>
  )

  return full ? createPortal(<div className="fixed inset-0 z-50 bg-black">{figure}</div>, document.body) : figure
}

function CaptionButton({ icon, label, onClick, strong }: { icon: IconName; label: string; onClick: () => void; strong?: boolean }) {
  return (
    <button type="button" onClick={onClick} className={cn('inline-flex shrink-0 items-center gap-1.5 rounded-md px-2 py-1.5 font-medium', strong ? 'bg-brand-600 hover:brightness-110' : 'bg-white/10 hover:bg-white/20')}>
      <Icon name={icon} className="size-3.5" />
      {label}
    </button>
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
