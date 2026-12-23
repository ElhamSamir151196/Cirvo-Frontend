import { Suspense, useMemo, useState, type ReactNode } from 'react'
import { useTranslation } from 'react-i18next'
import { Spinner } from '@/components/ui/Spinner'
import { cn } from '@/lib/utils/cn'
import { lazyWithReload } from '@/lib/utils/lazyWithReload'
import type { RoomRecordingControl } from '@/features/recordings/hooks/useRoomRecording'
import type { MediaSession, MediaState, TrackLike } from '../media/MediaSession'
import type { Player, Reaction, WorldModel } from '../types'
import type { Geometry } from '../world/geometry'
import type { WorldConnection, WorldState } from '../world/WorldConnection'
import { useRoomChat } from '../hooks/useRoomChat'
import { ChatPanel } from './ChatPanel'
import { ConnectionNotice } from './ConnectionNotice'
import { ControlBar } from './ControlBar'
import { MediaStage } from './MediaStage'
import { RecordingMark } from './RecordingMark'
import { OnlineList } from './OnlineList'

// PixiJS is large: it is loaded only when someone opens the office.
const OfficeCanvas = lazyWithReload(() => import('./OfficeCanvas'))

interface OfficeStageProps {
  world: WorldModel | undefined
  geometry: Geometry | null
  connection: WorldConnection | null
  state: WorldState
  media: MediaState
  session: MediaSession | null
  walkTo: (x: number, y: number) => boolean
  onRetry: () => void
  onLeave: () => void
  /** False for guests whose link doesn't allow chat. */
  canChat?: boolean
  /** The record button, for members who may record. */
  recorder?: RoomRecordingControl | null
  /** Someone clicked a room they may not enter. */
  onLockedRoom?: (roomId: string) => void
  /** Shown over the map. */
  overlay?: ReactNode
  resetKey?: number
  className?: string
}

/** The office itself: map, who is online, your conversation and the control bar. Used by members and guests. */
export function OfficeStage({ world, geometry, connection, state, media, session, walkTo, onRetry, onLeave, canChat = true, recorder = null, onLockedRoom, overlay, resetKey = 0, className }: OfficeStageProps) {
  const { t } = useTranslation('office')
  const players = useMemo(() => [...state.players.values()], [state.players])
  const speaking = useMemo(() => new Set(media.participants.filter((participant) => participant.speaking).map((participant) => participant.identity)), [media.participants])
  const chat = useRoomChat(state, canChat)
  // A screen someone shares fills the office until you ask for the map; the next one starts large again.
  const [shrunk, setShrunk] = useState<TrackLike | null>(null)
  const presenter = media.participants.find((participant) => participant.screen && !participant.local)
  const track = presenter?.screen
  const screen = presenter && track ? { presenter, track, large: track !== shrunk, onLarge: (large: boolean) => setShrunk(large ? null : track) } : null
  const me = state.you ? state.players.get(state.you) : undefined
  const here = (me?.room && world?.rooms.find((room) => room.id === me.room)?.name) || t('hallway')

  return (
    <section className={cn('fixed-colors relative overflow-hidden rounded-2xl bg-[#17123a]', className)} aria-label={t('mapLabel')}>
      {world && geometry ? (
        <Suspense fallback={<Loading />}>
          <OfficeCanvas
            world={world}
            geometry={geometry}
            players={players}
            you={state.you}
            resetKey={resetKey}
            onTileClick={(x, y) => {
              const room = geometry.roomAt(x, y)
              if (room && !room.can_enter) onLockedRoom?.(room.id)
              else walkTo(x, y)
            }}
            label={t('canvasLabel', { count: players.length })}
            speaking={speaking}
            reactions={state.reactions}
          />
        </Suspense>
      ) : (
        <Loading />
      )}

      {state.status === 'online' && (
        <>
          {!screen?.large && (
            <>
              <OnlineList players={players} you={state.you} world={world} />
              {/* On phones the list next to it already says where you are, and there is no room for both. */}
              <div className="absolute end-4 top-4 rounded-xl max-sm:hidden bg-slate-900/80 px-4 py-2 text-white shadow-lg backdrop-blur" data-testid="you-are-in">
                <p className="text-[11px] text-white/60">{t('youAreIn')}</p>
                <p className="text-sm font-semibold">{here}</p>
              </div>
            </>
          )}
          {state.recording && <RecordingMark key={state.recording.since} recording={state.recording} mine={state.recording.by === state.you} alone={screen?.large} />}
          <MediaStage media={media} session={session} players={players} you={state.you} world={world} reactions={state.reactions} screen={screen} recording={state.recording} chatOpen={chat.open} />
          <Announcer players={players} you={state.you} reactions={state.reactions} />
          {media.problem && (
            <Notice onDismiss={() => session?.dismissProblem()} dismissLabel={t('media.dismiss')}>
              {t(`media.problem.${media.problem}`)}
            </Notice>
          )}
          {recorder?.problem && (
            <Notice onDismiss={recorder.dismissProblem} dismissLabel={t('media.dismiss')}>
              {t(`recording.problem.${recorder.problem}`)}
            </Notice>
          )}
          <ControlBar recorder={recorder} onReact={(emoji) => connection?.react(emoji)} hand={{ up: !!me?.hand, toggle: () => connection?.raiseHand(!me?.hand) }} status={me?.status ?? 'available'} onStatus={(status) => connection?.setStatus(status)} onLeave={onLeave} media={media} session={session} chat={{ open: chat.open, unread: chat.unread, toggle: chat.toggle, blocked: !canChat ? t('chat.refused.not_allowed') : !chat.room ? t('chat.refused.no_room') : null }} />
          {chat.open ? (
            <ChatPanel key={chat.room} roomName={here} messages={chat.messages} you={state.you} refusal={state.chatRefusal} onSend={(text) => connection?.sendChat(text) ?? false} onClose={chat.toggle} />
          ) : screen?.large ? null : (
            <p className="absolute end-4 bottom-4 hidden max-w-56 rounded-xl bg-slate-900/80 p-3 text-xs text-white/80 shadow-lg backdrop-blur xl:block">{t('hint')}</p>
          )}
        </>
      )}

      {state.status === 'online' && overlay}
      <ConnectionNotice status={state.status} onRetry={onRetry} />
    </section>
  )
}

/** Reads reactions and raised hands of others to people who use a screen reader. */
function Announcer({ players, you, reactions }: { players: Player[]; you: string | null; reactions: Reaction[] }) {
  const { t } = useTranslation('office')
  const names = new Map(players.map((player) => [player.id, player.name]))

  return (
    <div role="log" aria-live="polite" className="sr-only" data-testid="reactions-log">
      {players.filter((player) => player.hand && player.id !== you).map((player) => (
        <p key={player.id}>{t('reactions.raised', { name: player.name })}</p>
      ))}
      {reactions.filter((reaction) => reaction.player !== you && names.has(reaction.player)).map((reaction) => (
        <p key={reaction.key}>{t('reactions.reacted', { name: names.get(reaction.player), emoji: t(`reactions.emoji.${reaction.emoji}`) })}</p>
      ))}
    </div>
  )
}

function Notice({ children, onDismiss, dismissLabel }: { children: ReactNode; onDismiss: () => void; dismissLabel: string }) {
  return (
    <div role="alert" className="absolute bottom-20 left-1/2 z-10 flex w-max max-w-[min(28rem,calc(100%-2rem))] -translate-x-1/2 items-start gap-3 rounded-xl bg-amber-50 p-3 text-sm text-amber-900 shadow-lg">
      <p>{children}</p>
      <button type="button" onClick={onDismiss} className="shrink-0 text-xs font-semibold underline">
        {dismissLabel}
      </button>
    </div>
  )
}

function Loading() {
  return (
    <div className="flex h-full items-center justify-center">
      <Spinner className="size-6 text-white" />
    </div>
  )
}
