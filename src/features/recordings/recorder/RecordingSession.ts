import type { MediaSpace, Player, RoomRecording } from '@/features/office/types'
import type { StoredRecording } from '../storage/recordingStore'
import type { Recording } from '../types'

/** `not_allowed` and `busy` come from the world server; `failed`: the recording couldn't start or broke off. */
export type RecordingProblem = 'no_room' | 'not_allowed' | 'busy' | 'failed' | 'storage'

export interface RecordingSessionState {
  phase: 'idle' | 'starting' | 'recording' | 'stopping'
  problem: RecordingProblem | null
}

/** What is going on around you in the office. */
export interface Surroundings {
  you: string | null
  players: ReadonlyMap<string, Player>
  /** The recording of the room you are in, from the world server. */
  recording: RoomRecording | null
  /** Why the world server refused your last request; a new object each time. */
  refusal: { reason: 'no_room' | 'not_allowed' | 'busy' } | null
  /** The conversation you hear right now (null while disconnected). */
  space: MediaSpace | null
}

export interface Recorder {
  start(): Promise<void>
  stop(): Promise<void>
}

export interface RecordingSessionOptions {
  organization: string
  userId: string
  mimeType: string
  /** Tells the world server (and so everyone in the room). */
  announce: (on: boolean) => void
  register: (organization: string, roomId: string, mimeType: string) => Promise<Recording>
  createRecorder: (handlers: { onPart: (part: Blob) => void; onError: () => void }) => Recorder
  uploads: {
    begin(recording: StoredRecording): Promise<void>
    append(id: string, data: ArrayBuffer): Promise<void>
    end(id: string, durationSeconds: number, participantIds: string[]): Promise<void>
  }
}

interface Active {
  id: string
  roomId: string
  startedAt: number
  recorder: Recorder
  participants: Set<string>
  /** Parts are stored one after the other. */
  storing: Promise<void>
}

/**
 * Recording the room you are in. Everyone is told first: the world server announces it, and only then does
 * the recorder start. It stops when you say so, when you leave the room or its conversation, or when the
 * room no longer allows it. Framework-free (React reads it with useSyncExternalStore).
 */
export class RecordingSession {
  private state: RecordingSessionState = { phase: 'idle', problem: null }
  private readonly listeners = new Set<() => void>()
  private readonly options: RecordingSessionOptions
  private around: Surroundings = { you: null, players: new Map(), recording: null, refusal: null, space: null }
  private active: Active | null = null
  /** The room we asked to record. */
  private asked: string | null = null
  private announceTimer: ReturnType<typeof setTimeout> | undefined
  /** Being registered and set up. */
  private beginning = false
  private destroyed = false

  constructor(options: RecordingSessionOptions) {
    this.options = options
  }

  subscribe = (listener: () => void) => {
    this.listeners.add(listener)
    return () => this.listeners.delete(listener)
  }

  getState = () => this.state

  start() {
    if (this.state.phase !== 'idle') return
    if (this.around.space?.kind !== 'room' || !this.around.space.room) return this.set({ problem: 'no_room' })
    this.asked = this.around.space.room
    this.set({ phase: 'starting', problem: null })
    this.options.announce(true)
    this.announceTimer = setTimeout(() => {
      if (this.state.phase === 'starting' && !this.active) this.cancel('failed')
    }, 10_000)
  }

  stop() {
    if (this.state.phase === 'recording') void this.finish(null)
  }

  dismissProblem() {
    this.set({ problem: null })
  }

  /** Call whenever anything around you changed. */
  update(around: Surroundings) {
    const previous = this.around
    this.around = around
    const mine = around.recording !== null && around.recording.by === around.you
    if (this.active) {
      for (const player of around.players.values()) {
        if (player.room === this.active.roomId && player.role !== 'guest') this.active.participants.add(player.id)
      }
    }

    if (this.state.phase === 'starting') {
      if (around.refusal && around.refusal !== previous.refusal) return this.cancel(around.refusal.reason)
      if (around.space?.room !== this.asked) return this.cancel(null)
      if (mine && !this.active && around.recording!.room === this.asked && !this.beginning) void this.begin(this.asked!)
    }
    if (this.state.phase === 'recording' && (!mine || around.space?.room !== this.active?.roomId)) void this.finish(null)
  }

  /** The office was closed. */
  destroy() {
    this.destroyed = true
    if (this.state.phase === 'recording') void this.finish(null)
    else if (this.state.phase === 'starting') this.cancel(null)
  }

  // --- Internals ----------------------------------------------------------------------------------

  private async begin(roomId: string) {
    clearTimeout(this.announceTimer)
    this.beginning = true
    const { organization, userId, mimeType } = this.options
    try {
      const recording = await this.options.register(organization, roomId, mimeType)
      const active: Active = {
        id: recording.id,
        roomId,
        startedAt: Date.now(),
        participants: new Set([userId]),
        storing: Promise.resolve(),
        recorder: this.options.createRecorder({ onPart: (part) => this.store(active, part), onError: () => void this.finish('failed') }),
      }
      await this.options.uploads.begin({ id: recording.id, organization, userId, title: recording.title, mimeType, startedAt: active.startedAt, updatedAt: active.startedAt, size: 0, participantIds: [userId], durationSeconds: null, reported: false })
      this.active = active

      // You left, or it was called off, while this was being set up.
      if (this.destroyed || this.state.phase !== 'starting') return await this.finish(null)
      await active.recorder.start()
      this.set({ phase: 'recording' })
      this.update(this.around)
    } catch {
      if (this.active) await this.finish('failed')
      else this.cancel('failed')
    } finally {
      this.beginning = false
    }
  }

  private store(active: Active, part: Blob) {
    active.storing = active.storing
      .then(async () => this.options.uploads.append(active.id, await part.arrayBuffer()))
      .catch(() => {
        // The disk is full: keep what we have.
        if (this.active === active && this.state.phase === 'recording') void this.finish('storage')
      })
  }

  private async finish(problem: RecordingProblem | null) {
    const active = this.active
    if (!active) return
    this.active = null
    this.set({ phase: 'stopping' })
    this.options.announce(false)
    const duration = Math.round((Date.now() - active.startedAt) / 1000)
    await active.recorder.stop().catch(() => {})
    await active.storing
    await this.options.uploads.end(active.id, duration, [...active.participants]).catch(() => {})
    this.asked = null
    this.set({ phase: 'idle', problem })
  }

  private cancel(problem: RecordingProblem | null) {
    clearTimeout(this.announceTimer)
    this.asked = null
    this.options.announce(false)
    this.set({ phase: 'idle', problem })
  }

  private set(patch: Partial<RecordingSessionState>) {
    this.state = { ...this.state, ...patch }
    this.listeners.forEach((listener) => listener())
  }
}
