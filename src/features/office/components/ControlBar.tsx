import { useEffect, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Icon, type IconName } from '@/components/ui/Icon'
import { Spinner } from '@/components/ui/Spinner'
import { cn } from '@/lib/utils/cn'
import type { RoomRecordingControl } from '@/features/recordings/hooks/useRoomRecording'
import type { MediaSession, MediaState } from '../media/MediaSession'
import { REACTIONS, type PlayerStatus, type ReactionEmoji } from '../types'

interface ControlBarProps {
  status: PlayerStatus
  onStatus: (status: PlayerStatus) => void
  onLeave: () => void
  media: MediaState
  session: MediaSession | null
  /** Null for people who can't record. */
  recorder: RoomRecordingControl | null
  /** `blocked`: why the room chat can't be used right now. */
  chat: { open: boolean; unread: number; blocked: string | null; toggle: () => void }
  onReact: (emoji: ReactionEmoji) => void
  hand: { up: boolean; toggle: () => void }
}

/** Bottom bar of the office: leave, microphone, camera, screen sharing, reactions, raised hand, room chat and your status. */
export function ControlBar({ status, onStatus, onLeave, media, session, recorder, chat, onReact, hand }: ControlBarProps) {
  const { t } = useTranslation('office')
  const connected = media.status === 'connected'

  // Why a control can't be used right now (null = it can).
  const reason = (permission: 'microphone' | 'camera' | 'screen_share'): string | null => {
    if (media.status === 'unavailable') return t('media.unavailable')
    if (permission === 'screen_share' && !connected) return t('controls.screenNeedsConversation')
    if (connected && media.allowed && !media.allowed[permission]) return t('controls.notAllowedHere')
    return null
  }

  const controls: { key: string; on: boolean; icon: IconName; offIcon: IconName; label: string; blocked: string | null; toggle: () => void }[] = [
    { key: 'microphone', on: media.microphone, icon: 'mic', offIcon: 'mic-off', label: t('controls.microphone'), blocked: reason('microphone'), toggle: () => void session?.toggleMicrophone() },
    { key: 'camera', on: media.camera, icon: 'video', offIcon: 'video-off', label: t('controls.camera'), blocked: reason('camera'), toggle: () => void session?.toggleCamera() },
    { key: 'screen', on: media.screen, icon: 'screen', offIcon: 'screen', label: t('controls.screen'), blocked: reason('screen_share'), toggle: () => void session?.toggleScreen() },
  ]

  return (
    <div className="absolute bottom-4 left-1/2 flex -translate-x-1/2 items-center gap-2 rounded-xl bg-slate-900/85 p-2 text-white max-sm:gap-1 max-sm:p-1.5 shadow-lg backdrop-blur" role="toolbar" aria-label={t('controls.label')}>
      <button type="button" onClick={onLeave} className="inline-flex h-9 items-center gap-2 rounded-lg bg-red-500 px-3 text-sm font-medium hover:bg-red-600 max-sm:h-8 max-sm:px-2">
        <Icon name="leave" className="size-4 rtl:rotate-180" />
        <span className="max-sm:sr-only">{t('controls.leave')}</span>
      </button>
      {controls.map((control) => (
        <button
          key={control.key}
          type="button"
          onClick={control.toggle}
          disabled={!!control.blocked}
          aria-label={control.label}
          aria-pressed={control.on}
          title={control.blocked ?? (control.on ? t('controls.turnOff', { control: control.label }) : t('controls.turnOn', { control: control.label }))}
          className={cn(
            'inline-flex size-9 shrink-0 items-center max-sm:size-8 justify-center rounded-lg transition-colors disabled:cursor-not-allowed disabled:text-white/30',
            control.blocked ? '' : control.on ? 'bg-white/15 text-white hover:bg-white/25' : 'bg-red-500/20 text-red-200 hover:bg-red-500/30',
            control.key === 'screen' && !control.blocked && !control.on && 'bg-white/5 text-white/80 hover:bg-white/15',
          )}
        >
          <Icon name={control.on ? control.icon : control.offIcon} className="size-4" />
        </button>
      ))}
      {recorder && <RecordButton recorder={recorder} />}
      <ReactionPicker onReact={onReact} />
      <button
        type="button"
        onClick={hand.toggle}
        aria-label={t('reactions.hand')}
        aria-pressed={hand.up}
        title={t(hand.up ? 'reactions.lower' : 'reactions.raise')}
        className={cn('inline-flex size-9 shrink-0 items-center max-sm:size-8 justify-center rounded-lg transition-colors', hand.up ? 'bg-amber-400 text-slate-900 hover:bg-amber-300' : 'bg-white/5 text-white/80 hover:bg-white/15')}
      >
        <Icon name="hand" className="size-4" />
      </button>
      <button
        type="button"
        onClick={chat.toggle}
        disabled={!!chat.blocked}
        aria-label={chat.unread > 0 ? t('chat.buttonUnread', { count: chat.unread }) : t('chat.button')}
        aria-pressed={chat.open}
        title={chat.blocked ?? t('chat.button')}
        className={cn(
          'relative inline-flex size-9 shrink-0 items-center max-sm:size-8 justify-center rounded-lg transition-colors disabled:cursor-not-allowed disabled:text-white/30',
          !chat.blocked && (chat.open ? 'bg-white/15 text-white hover:bg-white/25' : 'bg-white/5 text-white/80 hover:bg-white/15'),
        )}
      >
        <Icon name="message" className="size-4" />
        {chat.unread > 0 && (
          <span className="absolute -end-1 -top-1 min-w-4 rounded-full bg-red-500 px-1 text-center text-[10px] leading-4 font-semibold text-white" aria-hidden="true">
            {chat.unread > 9 ? '9+' : chat.unread}
          </span>
        )}
      </button>
      <button
        type="button"
        onClick={() => onStatus(status === 'busy' ? 'available' : 'busy')}
        aria-pressed={status === 'busy'}
        className={cn('inline-flex h-9 items-center gap-2 rounded-lg px-3 text-xs font-medium max-sm:h-8 max-sm:px-2.5', status === 'busy' ? 'bg-red-500/20 text-red-200' : 'bg-white/10 text-white')}
      >
        <span className={cn('size-2 rounded-full', status === 'busy' ? 'bg-red-500' : 'bg-green-500')} aria-hidden="true" />
        <span className="max-sm:sr-only">{t(`status.${status}`)}</span>
      </button>
    </div>
  )
}

/** The emoji button. The row stays open to send several; Escape or a click elsewhere closes it. */
function ReactionPicker({ onReact }: { onReact: (emoji: ReactionEmoji) => void }) {
  const { t } = useTranslation('office')
  const [open, setOpen] = useState(false)
  const root = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (!open) return
    const onKey = (event: KeyboardEvent) => event.key === 'Escape' && setOpen(false)
    const onPointer = (event: PointerEvent) => !root.current?.contains(event.target as Node) && setOpen(false)
    window.addEventListener('keydown', onKey)
    window.addEventListener('pointerdown', onPointer)
    return () => {
      window.removeEventListener('keydown', onKey)
      window.removeEventListener('pointerdown', onPointer)
    }
  }, [open])

  return (
    <div ref={root}>
      <button
        type="button"
        onClick={() => setOpen(!open)}
        aria-label={t('reactions.button')}
        aria-expanded={open}
        title={t('reactions.button')}
        className={cn('inline-flex size-9 shrink-0 items-center max-sm:size-8 justify-center rounded-lg transition-colors', open ? 'bg-white/15 text-white hover:bg-white/25' : 'bg-white/5 text-white/80 hover:bg-white/15')}
      >
        <Icon name="smile" className="size-4" />
      </button>
      {open && (
        // Placed over the middle of the whole bar, so it stays on screen on a phone.
        <div role="group" aria-label={t('reactions.button')} className="absolute bottom-full left-1/2 mb-2 flex -translate-x-1/2 gap-1 rounded-xl bg-slate-900/95 p-1.5 shadow-lg">
          {REACTIONS.map((emoji) => (
            <button key={emoji} type="button" onClick={() => onReact(emoji)} aria-label={t(`reactions.emoji.${emoji}`)} title={t(`reactions.emoji.${emoji}`)} className="size-10 rounded-lg text-xl transition-transform hover:scale-125 hover:bg-white/10">
              {emoji}
            </button>
          ))}
        </div>
      )}
    </div>
  )
}

function RecordButton({ recorder }: { recorder: RoomRecordingControl }) {
  const { t } = useTranslation('office')
  const on = recorder.phase === 'recording'
  const changing = recorder.phase === 'starting' || recorder.phase === 'stopping'
  const label = t(on ? 'recording.stop' : 'recording.start')

  return (
    <button
      type="button"
      onClick={recorder.toggle}
      disabled={changing || !!recorder.blocked}
      aria-label={label}
      aria-pressed={on}
      title={changing ? t(`recording.${recorder.phase as 'starting'}`) : recorder.blocked ? t(`recording.blocked.${recorder.blocked}`) : label}
      className={cn(
        'inline-flex size-9 shrink-0 items-center max-sm:size-8 justify-center rounded-lg transition-colors disabled:cursor-not-allowed disabled:text-white/30',
        on ? 'bg-red-600 text-white hover:bg-red-700' : !recorder.blocked && !changing && 'bg-white/5 text-red-300 hover:bg-white/15',
      )}
    >
      {changing ? <Spinner /> : <span className={cn('size-3.5 bg-current', on ? 'rounded-sm' : 'rounded-full ring-2 ring-current ring-offset-2 ring-offset-slate-900')} aria-hidden="true" />}
    </button>
  )
}
