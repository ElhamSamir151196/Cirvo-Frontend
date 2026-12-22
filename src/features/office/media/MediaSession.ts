import type { MediaPermissions, MediaSpace, MediaToken } from '../types'

/** The bits of a LiveKit track the UI uses (attach to a <video> / <audio> element). */
export interface TrackLike {
  attach(element: HTMLMediaElement): HTMLMediaElement
  detach(element: HTMLMediaElement): HTMLMediaElement
  /** The browser's own track (for recording). */
  readonly mediaStreamTrack?: MediaStreamTrack
}

interface PublicationLike {
  track?: TrackLike
  isMuted: boolean
}

interface ParticipantLike {
  identity: string
  name?: string
  isSpeaking: boolean
  getTrackPublication(source: string): PublicationLike | undefined
}

interface LocalParticipantLike extends ParticipantLike {
  setMicrophoneEnabled(enabled: boolean): Promise<unknown>
  setCameraEnabled(enabled: boolean): Promise<unknown>
  setScreenShareEnabled(enabled: boolean, options?: { audio?: boolean }): Promise<unknown>
}

/** The bits of a LiveKit `Room` used here, so tests can pass a fake. */
export interface RoomLike {
  on(event: string, listener: (...args: never[]) => void): unknown
  connect(url: string, token: string): Promise<void>
  disconnect(): Promise<void>
  startAudio(): Promise<void>
  readonly canPlaybackAudio: boolean
  readonly localParticipant: LocalParticipantLike
  readonly remoteParticipants: ReadonlyMap<string, ParticipantLike>
}

export type MediaStatus =
  /** Not in a conversation. */
  | 'idle'
  | 'connecting'
  | 'connected'
  /** You left this conversation ("Leave conversation"); you are back in when you walk into another one. */
  | 'declined'
  /** Audio and video aren't configured on the server. */
  | 'unavailable'
  | 'failed'

/**
 * A browser refused the microphone / camera (blocked in the site settings), or there is no such device;
 * or a screen can't be shared: not from this browser at all (phones), or it didn't work this time.
 */
export type MediaProblem = 'permission' | 'device' | 'screenUnsupported' | 'screen' | null

/** No phone browser lets a website share the screen; some still have the function and refuse every call. */
const onPhone = () => /Android|iPhone|iPad|iPod/i.test(navigator.userAgent)

function screenProblem(error: { name?: string; message?: string }): MediaProblem {
  if (error.name === 'DeviceUnsupportedError' || onPhone()) return 'screenUnsupported'
  // Closing the picker is a choice, not a problem; macOS refusing the browser looks the same but for its message.
  return error.name === 'NotAllowedError' && !/system/i.test(error.message ?? '') ? null : 'screen'
}

export interface ParticipantView {
  identity: string
  name: string
  local: boolean
  speaking: boolean
  microphone: boolean
  camera: TrackLike | null
  screen: TrackLike | null
  /** Remote sound to play (voice, and the shared screen's sound). */
  audio: TrackLike[]
}

export interface MediaState {
  status: MediaStatus
  space: MediaSpace | null
  allowed: MediaPermissions | null
  participants: ParticipantView[]
  /** What you chose; it stays when you walk from one conversation to the next. */
  microphone: boolean
  camera: boolean
  screen: boolean
  problem: MediaProblem
  /** The browser blocked playing sound until the page is clicked. */
  audioBlocked: boolean
}

export interface MediaSessionOptions {
  getToken: (pass: string) => Promise<MediaToken>
  /** Ask the world server for a fresh pass (it answers with a new `media` message). */
  requestPass: () => void
  isUnavailable: (error: unknown) => boolean
  isPassRefused: (error: unknown) => boolean
  createRoom?: () => Promise<RoomLike>
  storage?: Pick<Storage, 'getItem' | 'setItem'>
  /** You may record: receive everyone's full picture, also while this tab is in the background. */
  fullVideo?: boolean
}

/** Storage key of the microphone / camera choice. */
export const MEDIA_PREFERENCES = 'cirvo.media'
const SOURCES = { camera: 'camera', microphone: 'microphone', screen: 'screen_share', screenAudio: 'screen_share_audio' } as const
const ROOM_EVENTS = [
  'participantConnected',
  'participantDisconnected',
  'participantNameChanged',
  'trackSubscribed',
  'trackUnsubscribed',
  'trackMuted',
  'trackUnmuted',
  'localTrackPublished',
  'localTrackUnpublished',
  'activeSpeakersChanged',
  'audioPlaybackChanged',
]

// LiveKit is large: it loads with the first conversation, not with the office.
const defaultRoom = async (fullVideo = false): Promise<RoomLike> => {
  const { Room, VideoPresets } = await import('livekit-client')
  // Office tiles are small: 360p cameras keep bandwidth and CPU low for everyone. Screen shares keep their own size.
  return new Room({
    // Otherwise only the size a tile needs is received, and nothing while it is out of sight.
    adaptiveStream: !fullVideo,
    dynacast: true,
    videoCaptureDefaults: { resolution: VideoPresets.h360.resolution },
    publishDefaults: { videoSimulcastLayers: [VideoPresets.h180] },
  }) as unknown as RoomLike
}

/**
 * Your audio / video connection in the office. The world server decides which conversation you are in
 * (`setSpace`); this joins its media room, leaves the previous one, and keeps your microphone / camera
 * choice from one conversation to the next. Framework-free (React reads it with useSyncExternalStore).
 */
export class MediaSession {
  private state: MediaState
  private readonly listeners = new Set<() => void>()
  private readonly options: MediaSessionOptions
  private room: RoomLike | null = null
  /** Bumped on every join / leave, so a slow join that was overtaken is dropped. */
  private generation = 0
  private declined: string | null = null
  /** A join is under way (token request or media connection). */
  private joining = false
  private passRetries = new Map<string, number>()

  constructor(options: MediaSessionOptions) {
    this.options = options
    const saved = this.preferences()
    this.state = { status: 'idle', space: null, allowed: null, participants: [], microphone: saved.microphone, camera: saved.camera, screen: false, problem: null, audioBlocked: false }
  }

  subscribe = (listener: () => void) => {
    this.listeners.add(listener)
    return () => this.listeners.delete(listener)
  }

  getState = () => this.state

  /** The conversation the world server put you in (null = none). */
  setSpace(space: MediaSpace | null) {
    const current = this.state.space
    if (!space) {
      this.declined = null
      return void this.disconnect({ status: 'idle', space: null })
    }
    if (space.id === this.declined) return this.set({ space })
    // Same conversation, new pass: keep the media connection (or the join under way). A pass we asked
    // for because we aren't connected starts the join.
    if (current?.id === space.id && (this.room !== null || this.joining)) return this.set({ space })
    void this.join(space)
  }

  /** "Leave conversation": stay in the office, out of this conversation's audio and video. */
  leaveConversation() {
    if (!this.state.space) return
    this.declined = this.state.space.id
    void this.disconnect({ status: 'declined' })
  }

  /** "Join again" after leaving: passes are short-lived, so ask for a fresh one. */
  rejoin() {
    this.declined = null
    this.passRetries.clear()
    this.set({ status: 'connecting' })
    this.options.requestPass()
  }

  toggleMicrophone() {
    return this.toggle('microphone', (room, on) => room.localParticipant.setMicrophoneEnabled(on))
  }

  toggleCamera() {
    return this.toggle('camera', (room, on) => room.localParticipant.setCameraEnabled(on))
  }

  toggleScreen() {
    return this.toggle('screen', (room, on) => room.localParticipant.setScreenShareEnabled(on, { audio: true }))
  }

  /** After a click: browsers only play sound once the page was interacted with. */
  async startAudio() {
    await this.room?.startAudio()
    this.refresh()
  }

  /** Your own microphone and shared sound: never played back to you, but they belong in a recording. */
  ownAudio(): TrackLike[] {
    return [SOURCES.microphone, SOURCES.screenAudio].flatMap((source) => {
      const publication = this.room?.localParticipant.getTrackPublication(source)
      return publication?.track && !publication.isMuted ? [publication.track] : []
    })
  }

  dismissProblem() {
    this.set({ problem: null })
  }

  destroy() {
    this.declined = null
    void this.disconnect({ status: 'idle', space: null })
  }

  // --- Internals ----------------------------------------------------------------------------------

  private async join(space: MediaSpace) {
    const generation = ++this.generation
    this.joining = true
    await this.closeRoom()
    this.set({ status: 'connecting', space, allowed: null, participants: [], screen: false })

    let token: MediaToken
    try {
      token = await this.options.getToken(space.pass)
    } catch (error) {
      if (generation !== this.generation) return
      this.joining = false
      if (this.options.isUnavailable(error)) return this.set({ status: 'unavailable' })
      // An expired pass (e.g. the page was in the background): one fresh pass per conversation.
      const retries = this.passRetries.get(space.id) ?? 0
      if (this.options.isPassRefused(error) && retries < 1) {
        this.passRetries.set(space.id, retries + 1)
        return this.options.requestPass()
      }
      return this.set({ status: 'failed' })
    }
    if (generation !== this.generation) return

    let room: RoomLike
    try {
      room = await (this.options.createRoom?.() ?? defaultRoom(this.options.fullVideo))
      for (const event of ROOM_EVENTS) room.on(event, () => room === this.room && this.refresh())
      room.on('disconnected', () => this.lost(room))
      this.room = room
      await room.connect(token.url, token.token)
    } catch {
      if (generation === this.generation) {
        this.joining = false
        this.room = null
        this.set({ status: 'failed' })
      }
      return
    }
    if (generation !== this.generation) {
      void room.disconnect()
      return
    }

    this.joining = false
    this.passRetries.delete(space.id)
    this.set({ status: 'connected', allowed: token.allowed })
    // Bring back what you had on, where this conversation allows it.
    if (this.state.microphone && token.allowed.microphone) await this.apply('microphone', true, (r) => r.localParticipant.setMicrophoneEnabled(true))
    if (this.state.camera && token.allowed.camera) await this.apply('camera', true, (r) => r.localParticipant.setCameraEnabled(true))
    this.refresh()
  }

  /** The media connection dropped for good (LiveKit already retried): rejoin with a fresh pass. */
  private lost(room: RoomLike) {
    if (room !== this.room) return
    this.room = null
    this.set({ status: 'connecting', participants: [] })
    if (this.state.space) this.options.requestPass()
  }

  private async toggle(choice: 'microphone' | 'camera' | 'screen', change: (room: RoomLike, on: boolean) => Promise<unknown>) {
    const on = !this.state[choice]
    const permission = { microphone: 'microphone', camera: 'camera', screen: 'screen_share' } as const
    // Not allowed here: nothing to change (the button is disabled anyway).
    if (this.room && this.state.allowed && !this.state.allowed[permission[choice]]) return

    this.set({ [choice]: on, problem: null } as Partial<MediaState>)
    if (choice !== 'screen') this.savePreferences()
    if (this.room && this.state.status === 'connected') await this.apply(choice, on, (room) => change(room, on))
    this.refresh()
  }

  private async apply(choice: 'microphone' | 'camera' | 'screen', on: boolean, change: (room: RoomLike) => Promise<unknown>) {
    const room = this.room
    if (!room) return
    try {
      await change(room)
    } catch (error) {
      const { name } = error as { name?: string }
      const problem: MediaProblem = choice === 'screen' ? screenProblem(error as Error) : name === 'NotAllowedError' || name === 'SecurityError' ? 'permission' : 'device'
      this.set({ [choice]: !on, problem } as Partial<MediaState>)
      if (choice !== 'screen') this.savePreferences()
    }
  }

  private async disconnect(patch: Partial<MediaState>) {
    this.generation += 1
    this.joining = false
    this.set({ participants: [], allowed: null, screen: false, ...patch })
    await this.closeRoom()
  }

  private async closeRoom() {
    const room = this.room
    this.room = null
    if (room) await room.disconnect().catch(() => {})
  }

  private refresh() {
    const room = this.room
    if (!room) return this.set({ participants: [] })

    const local = room.localParticipant
    const view = (participant: ParticipantLike, isLocal: boolean): ParticipantView => {
      const track = (source: string) => {
        const publication = participant.getTrackPublication(source)
        return publication?.track && !publication.isMuted ? publication.track : null
      }
      const microphone = participant.getTrackPublication(SOURCES.microphone)
      return {
        identity: participant.identity,
        name: participant.name || participant.identity,
        local: isLocal,
        speaking: participant.isSpeaking,
        microphone: !!microphone && !microphone.isMuted,
        camera: track(SOURCES.camera),
        screen: track(SOURCES.screen),
        audio: isLocal ? [] : [track(SOURCES.microphone), track(SOURCES.screenAudio)].filter((item): item is TrackLike => item !== null),
      }
    }

    this.set({
      participants: [view(local, true), ...[...room.remoteParticipants.values()].map((participant) => view(participant, false))],
      screen: !!local.getTrackPublication(SOURCES.screen)?.track,
      audioBlocked: !room.canPlaybackAudio,
    })
  }

  private preferences(): { microphone: boolean; camera: boolean } {
    try {
      const saved = JSON.parse(this.storage()?.getItem(MEDIA_PREFERENCES) ?? '{}') as Partial<Record<'microphone' | 'camera', unknown>>
      return { microphone: saved.microphone === true, camera: saved.camera === true }
    } catch {
      return { microphone: false, camera: false }
    }
  }

  private savePreferences() {
    this.storage()?.setItem(MEDIA_PREFERENCES, JSON.stringify({ microphone: this.state.microphone, camera: this.state.camera }))
  }

  private storage() {
    return this.options.storage ?? (typeof localStorage === 'undefined' ? undefined : localStorage)
  }

  private set(patch: Partial<MediaState>) {
    this.state = { ...this.state, ...patch }
    this.listeners.forEach((listener) => listener())
  }
}
