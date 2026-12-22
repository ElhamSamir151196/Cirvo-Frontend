import { useTranslation } from 'react-i18next'
import { Icon } from '@/components/ui/Icon'
import type { MediaSession, MediaState } from '../media/MediaSession'
import type { Player, Reaction, WorldModel } from '../types'
import { MediaTile, TrackElement } from './MediaTile'

/**
 * Your conversation, top of the map: who you talk with (camera tiles), a shared screen, and
 * "Leave conversation". Plays everyone's sound. Hidden when you aren't near anyone.
 */
export function MediaStage({ media, session, players, you, world, reactions }: { media: MediaState; session: MediaSession | null; players: Player[]; you: string | null; world: WorldModel | undefined; reactions: Reaction[] }) {
  const { t } = useTranslation('office')
  const space = media.space
  if (!space || media.status === 'idle') return null

  const others = players.filter((player) => player.id !== you && player.space === space.id)
  const title =
    space.kind === 'room'
      ? t('media.meeting', { room: world?.rooms.find((room) => room.id === space.room)?.name ?? '' })
      : others.length === 0
        ? t('media.nearby')
        : others.length === 1
          ? t('media.talkingWith', { name: others[0]!.name })
          : t('media.talkingWithMany', { name: others[0]!.name, count: others.length - 1 })
  const presenter = media.participants.find((participant) => participant.screen)

  return (
    <section className="absolute bottom-20 left-1/2 flex w-[min(40rem,calc(100%-2rem))] -translate-x-1/2 flex-col items-center gap-2" aria-label={t('media.label')} data-testid="media-stage">
      {presenter?.screen && (
        <figure className="w-full overflow-hidden rounded-xl bg-black shadow-lg ring-1 ring-white/10" data-testid="screen-share">
          <TrackElement track={presenter.screen} kind="video" className="max-h-[40vh] w-full object-contain" />
          <figcaption className="bg-slate-900/90 px-3 py-1 text-xs text-white">{presenter.local ? t('media.youShare') : t('media.sharing', { name: presenter.name })}</figcaption>
        </figure>
      )}

      {media.status === 'connected' && media.participants.length > 0 && (
        <div className="flex max-w-full gap-2 overflow-x-auto pb-1">
          {media.participants.map((participant) => (
            <MediaTile
              key={participant.identity}
              participant={participant}
              hand={players.some((player) => player.id === participant.identity && !!player.hand)}
              reaction={reactions.findLast((reaction) => reaction.player === participant.identity)}
            />
          ))}
        </div>
      )}

      {media.audioBlocked && media.status === 'connected' && (
        <button type="button" onClick={() => void session?.startAudio()} className="inline-flex items-center gap-2 rounded-lg bg-amber-400 px-3 py-1.5 text-xs font-semibold text-slate-900 shadow">
          <Icon name="speaker" className="size-4" />
          {t('media.enableSound')}
        </button>
      )}

      <div className="flex max-w-full items-center gap-3 rounded-xl bg-slate-900/85 px-3 py-2 text-white shadow-lg backdrop-blur">
        <Icon name={space.kind === 'room' ? 'users' : 'mic'} className="size-4 shrink-0 text-green-300" />
        <div className="min-w-0">
          <p className="truncate text-sm font-medium">{title}</p>
          <StatusNote media={media} />
        </div>
        {media.status === 'declined' ? (
          <button type="button" onClick={() => session?.rejoin()} className="shrink-0 rounded-lg bg-green-500 px-2.5 py-1 text-xs font-medium hover:bg-green-600">
            {t('media.rejoin')}
          </button>
        ) : (
          <button type="button" onClick={() => session?.leaveConversation()} className="shrink-0 rounded-lg bg-white/10 px-2.5 py-1 text-xs font-medium hover:bg-white/20">
            {t('media.leaveConversation')}
          </button>
        )}
      </div>

      {media.participants.flatMap((participant) => participant.audio.map((track, index) => <TrackElement key={`${participant.identity}-${index}`} track={track} kind="audio" />))}
    </section>
  )
}

function StatusNote({ media }: { media: MediaState }) {
  const { t } = useTranslation('office')
  const note = { connecting: t('media.connecting'), unavailable: t('media.unavailable'), failed: t('media.failed'), declined: t('media.declined') }[media.status as 'connecting']
  return note ? <p className="truncate text-xs text-white/60">{note}</p> : null
}
