import { useTranslation } from 'react-i18next'
import { Icon } from '@/components/ui/Icon'
import { cn } from '@/lib/utils/cn'
import type { MediaSession, MediaState, ParticipantView, TrackLike } from '../media/MediaSession'
import type { Player, Reaction, RoomRecording, WorldModel } from '../types'
import { MediaTile, TrackElement } from './MediaTile'
import { SharedScreen, SharingNote } from './SharedScreen'

/** Someone else's shared screen, and whether it fills the office. */
export interface StageScreen {
  presenter: ParticipantView
  track: TrackLike
  large: boolean
  onLarge: (large: boolean) => void
}

interface MediaStageProps {
  media: MediaState
  session: MediaSession | null
  players: Player[]
  you: string | null
  world: WorldModel | undefined
  reactions: Reaction[]
  screen?: StageScreen | null
  recording?: RoomRecording | null
  chatOpen?: boolean
}

/**
 * Your conversation, over the map: who you talk with (camera tiles), a shared screen, and
 * "Leave conversation". A shared screen takes the whole office, with the people beside it.
 * Plays everyone's sound. Hidden when you aren't near anyone.
 */
export function MediaStage({ media, session, players, you, world, reactions, screen = null, recording = null, chatOpen = false }: MediaStageProps) {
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
  const sharing = media.participants.some((participant) => participant.screen && participant.local)

  const large = !!screen?.large

  return (
    <section
      className={cn(
        'absolute flex flex-col items-center gap-2',
        large
          ? cn('inset-0 bg-night-950 p-2 pb-19', recording && 'pt-14', chatOpen && 'sm:pe-78')
          : 'bottom-20 left-1/2 max-h-[calc(100%-6rem)] w-[min(40rem,calc(100%-2rem))] -translate-x-1/2 lg:w-[clamp(26rem,calc(100%-31rem),40rem)]',
      )}
      aria-label={t('media.label')}
      data-testid="media-stage"
    >
      <div className={large ? 'flex min-h-0 w-full flex-1 flex-col items-center gap-2 sm:flex-row sm:items-stretch' : 'contents'}>
        {screen && <SharedScreen presenter={screen.presenter} track={screen.track} large={large} onLarge={screen.onLarge} recording={recording} />}

        {media.status === 'connected' && media.participants.length > 0 && (
          <div className={cn('flex max-w-full shrink-0 gap-2 overflow-x-auto', large ? 'sm:flex-col sm:overflow-y-auto sm:p-0.5' : 'pb-1')}>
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
      </div>

      {sharing && <SharingNote onStop={() => void session?.toggleScreen()} />}

      {media.audioBlocked && media.status === 'connected' && (
        <button type="button" onClick={() => void session?.startAudio()} className="inline-flex shrink-0 items-center gap-2 rounded-lg bg-amber-400 px-3 py-1.5 text-xs font-semibold text-slate-900 shadow">
          <Icon name="speaker" className="size-4" />
          {t('media.enableSound')}
        </button>
      )}

      {!large && (
        <div className="flex max-w-full shrink-0 items-center gap-3 rounded-xl bg-slate-900/85 px-3 py-2 text-white shadow-lg backdrop-blur">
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
      )}

      {media.participants.flatMap((participant) => participant.audio.map((track, index) => <TrackElement key={`${participant.identity}-${index}`} track={track} kind="audio" />))}
    </section>
  )
}

function StatusNote({ media }: { media: MediaState }) {
  const { t } = useTranslation('office')
  const note = { connecting: t('media.connecting'), unavailable: t('media.unavailable'), failed: t('media.failed'), declined: t('media.declined') }[media.status as 'connecting']
  return note ? <p className="truncate text-xs text-white/60">{note}</p> : null
}
