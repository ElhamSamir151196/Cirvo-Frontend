import { useEffect, useRef, type SyntheticEvent } from 'react'
import { useTranslation } from 'react-i18next'
import { Icon } from '@/components/ui/Icon'
import { AVATAR_TONES, avatarTone, initials } from '@/components/ui/avatarTone'
import { cn } from '@/lib/utils/cn'
import type { ParticipantView, TrackLike } from '../media/MediaSession'
import type { Reaction } from '../types'

const TONES = ['bg-rose-100 text-rose-700', 'bg-amber-100 text-amber-700', 'bg-emerald-100 text-emerald-700', 'bg-sky-100 text-sky-700', 'bg-violet-100 text-violet-700']

/** Plays a LiveKit track in a <video> / <audio> element while mounted. */
export function TrackElement({ track, kind, className, mirror, onShape }: { track: TrackLike; kind: 'video' | 'audio'; className?: string; mirror?: boolean; onShape?: (event: SyntheticEvent<HTMLVideoElement>) => void }) {
  const ref = useRef<HTMLVideoElement & HTMLAudioElement>(null)

  useEffect(() => {
    const element = ref.current
    if (!element) return
    track.attach(element)
    return () => {
      track.detach(element)
    }
  }, [track])

  return kind === 'video' ? (
    <video ref={ref} autoPlay playsInline muted onLoadedMetadata={onShape} onResize={onShape} className={cn(className, mirror && '-scale-x-100')} />
  ) : (
    <audio ref={ref} autoPlay />
  )
}

/** One person in your conversation: camera (or initials), name, muted microphone, speaking ring, raised hand and reaction. */
export function MediaTile({ participant, hand = false, reaction }: { participant: ParticipantView; hand?: boolean; reaction?: Reaction }) {
  const { t } = useTranslation('office')
  const tone = TONES[avatarTone(participant.name, AVATAR_TONES)]

  return (
    <figure
      className={cn(
        'relative h-20 w-28 shrink-0 overflow-hidden rounded-xl bg-slate-800 ring-2 transition-shadow',
        participant.speaking ? 'ring-green-400 shadow-[0_0_0_4px_rgba(74,222,128,0.25)]' : 'ring-white/10',
      )}
      data-testid="media-tile"
      aria-label={participant.local ? t('media.youTile') : participant.name}
    >
      {participant.camera ? (
        <TrackElement track={participant.camera} kind="video" className="size-full object-cover" mirror={participant.local} />
      ) : (
        <div className="flex size-full items-center justify-center">
          <span className={cn('flex size-10 items-center justify-center rounded-full text-sm font-semibold', tone)}>{initials(participant.name)}</span>
        </div>
      )}
      {hand && (
        <span className="absolute start-1 top-1 rounded-md bg-amber-400 px-1 text-sm leading-6" aria-hidden="true">
          ✋
        </span>
      )}
      {reaction && (
        <span key={reaction.key} className="absolute end-1 top-0 animate-bounce text-3xl motion-reduce:animate-none" aria-hidden="true">
          {reaction.emoji}
        </span>
      )}
      <figcaption className="absolute inset-x-1 bottom-1 flex items-center gap-1 rounded-md bg-slate-900/70 px-1.5 py-0.5 text-[11px] text-white">
        <span className="truncate">{participant.local ? t('you') : participant.name}</span>
        {!participant.microphone && <Icon name="mic-off" className="ms-auto size-3 shrink-0 text-red-300" aria-label={t('media.muted')} />}
      </figcaption>
    </figure>
  )
}
