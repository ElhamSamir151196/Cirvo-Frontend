import type { ChatMessage, ChatRefusal, Direction, MediaSpace, Player, PlayerStatus, Reaction, ReactionEmoji, RecordRefusal, RoomRecording, ServerMessage, WorldTicket } from '../types'
import { STEPS, type Geometry } from './geometry'

export type ConnectionStatus =
  /** Getting a ticket / opening the socket. */
  | 'connecting'
  | 'online'
  /** Lost the connection; trying again with a back-off. */
  | 'reconnecting'
  /** The same member opened the office in another tab or device. */
  | 'replaced'
  /** No world server configured, or this workspace is gone. */
  | 'unavailable'
  /** We left. */
  | 'left'
  /** A guest's visit is over (link revoked or expired). */
  | 'ended'

export interface WorldState {
  status: ConnectionStatus
  you: string | null
  players: Map<string, Player>
  /** The map version the server uses; differs from ours after `world_updated`. */
  version: string | null
  /** The conversation you are in (with a fresh pass each time it changes). */
  media: MediaSpace | null
  /** Room messages received since you came in, every room you were in, oldest first. */
  chat: ChatMessage[]
  /** Why your last message wasn't sent. */
  chatRefusal: ChatRefusal | null
  /** The recording of the room you are in. */
  recording: RoomRecording | null
  /** Why you couldn't record; a new object each time. */
  recordRefusal: { reason: RecordRefusal } | null
  /** Emoji reactions shown right now; each goes away by itself. */
  reactions: Reaction[]
  /** Rooms the server lets us enter, after `refreshAccess`; a new list each time. */
  access: string[] | null
  /** The locked room we just walked into, until we walk somewhere else. */
  locked: string | null
}

export const initialWorldState: WorldState = { status: 'connecting', you: null, players: new Map(), version: null, media: null, chat: [], chatRefusal: null, recording: null, recordRefusal: null, reactions: [], access: null, locked: null }

export interface SocketLike {
  readonly readyState: number
  send(data: string): void
  close(code?: number, reason?: string): void
  onopen: ((event: Event) => void) | null
  onmessage: ((event: MessageEvent) => void) | null
  onclose: ((event: CloseEvent) => void) | null
}

export interface WorldConnectionOptions {
  getTicket: () => Promise<WorldTicket>
  createSocket?: (url: string) => SocketLike
  /** Called when the map or rooms changed on the server (reload the world model). */
  onWorldUpdated?: (version: string) => void
  /** Thrown by getTicket when the world can't be used at all (e.g. 503 world_unavailable). */
  isUnavailable?: (error: unknown) => boolean
  maxBackoffMs?: number
}

const OPEN = 1
const KEPT_MESSAGES = 200
export const REACTION_MS = 4000
const STOP_CODES = new Set([1000, 4000, 4002, 4003])

/**
 * One member's connection to the world server, framework-free so it can be tested without a browser.
 * Own steps are shown immediately (prediction) and put back when the server answers `rejected`.
 */
export class WorldConnection {
  private state: WorldState = initialWorldState
  private readonly listeners = new Set<() => void>()
  private socket: SocketLike | null = null
  private seq = 0
  private reactionKey = 0
  private attempt = 0
  private retryTimer: ReturnType<typeof setTimeout> | null = null
  private stopped = false
  private refreshing = false
  private geometry: Geometry | null = null
  private wanted: { status: PlayerStatus; idle: boolean } = { status: 'available', idle: false }

  private readonly options: WorldConnectionOptions

  constructor(options: WorldConnectionOptions) {
    this.options = options
  }

  // --- React bridge (useSyncExternalStore) ---------------------------------------------------------

  subscribe = (listener: () => void) => {
    this.listeners.add(listener)
    return () => this.listeners.delete(listener)
  }

  getState = () => this.state

  get me(): Player | null {
    return this.state.you ? (this.state.players.get(this.state.you) ?? null) : null
  }

  // --- Lifecycle ----------------------------------------------------------------------------------

  setGeometry(geometry: Geometry) {
    this.geometry = geometry
  }

  async connect() {
    this.stopped = false
    this.set({ status: this.attempt === 0 ? 'connecting' : 'reconnecting' })

    let ticket: WorldTicket
    try {
      ticket = await this.options.getTicket()
    } catch (error) {
      if (this.stopped) return
      if (this.options.isUnavailable?.(error)) return this.set({ status: 'unavailable' })
      return this.retry()
    }
    if (this.stopped) return

    const socket = (this.options.createSocket ?? ((url) => new WebSocket(url)))(ticket.url)
    this.socket = socket
    socket.onopen = () => socket.send(JSON.stringify({ type: 'auth', ticket: ticket.ticket }))
    socket.onmessage = (event) => this.receive(JSON.parse(String(event.data)) as ServerMessage)
    socket.onclose = (event) => {
      if (this.socket !== socket) return
      this.socket = null
      if (this.stopped) return
      if (event.code === 4002) return this.set({ status: 'replaced', players: new Map(), media: null, recording: null, reactions: [] })
      if (event.code === 4003) return this.set({ status: 'unavailable', players: new Map(), media: null, recording: null, reactions: [] })
      if (event.code === 4005) return this.set({ status: 'ended', players: new Map(), media: null, recording: null, reactions: [] })
      if (STOP_CODES.has(event.code)) return this.set({ status: 'left', players: new Map(), media: null, recording: null, reactions: [] })
      this.retry()
    }
  }

  /** Leave the office (closes the socket; no reconnect). */
  leave() {
    this.stopped = true
    if (this.retryTimer) clearTimeout(this.retryTimer)
    if (this.socket?.readyState === OPEN) this.socket.send(JSON.stringify({ type: 'leave' }))
    this.socket?.close(1000, 'leave')
    this.socket = null
    this.set({ status: 'left', players: new Map(), you: null, media: null, recording: null, reactions: [] })
  }

  // --- Actions ------------------------------------------------------------------------------------

  /** Asks to step; returns false when the step is clearly impossible (wall, locked room). */
  move(dir: Direction): boolean {
    const me = this.me
    if (!me || this.state.status !== 'online') return false

    const x = me.x + STEPS[dir].x
    const y = me.y + STEPS[dir].y
    if (this.geometry && !this.geometry.canStand(x, y)) {
      if (me.dir !== dir) this.updatePlayer(me.id, { dir })
      const room = this.geometry.isBlocked(x, y) ? null : this.geometry.roomAt(x, y)
      if (room && this.state.locked !== room.id) this.set({ locked: room.id })
      return false
    }

    if (this.state.locked) this.set({ locked: null })
    this.seq += 1
    this.send({ type: 'move', dir, seq: this.seq })
    this.updatePlayer(me.id, { x, y, dir, room: this.geometry?.roomAt(x, y)?.id ?? null })
    return true
  }

  setStatus(status: PlayerStatus) {
    this.wanted.status = status
    this.send({ type: 'status', status })
    if (this.state.you) this.updatePlayer(this.state.you, { status })
  }

  /** Asks the world server for a fresh pass for the current conversation (the last one was refused). */
  requestPass() {
    this.send({ type: 'media_pass' })
  }

  /**
   * An admin let us into a room: gives the server a fresh ticket, without leaving the office. The answer
   * shows in `access`; without one (offline, no ticket) call it again.
   */
  async refreshAccess() {
    const { socket } = this
    if (this.refreshing || this.state.status !== 'online' || !socket) return
    this.refreshing = true
    try {
      const { ticket } = await this.options.getTicket()
      // After a reconnect the new connection asks for its own.
      if (this.socket === socket) this.send({ type: 'access', ticket })
    } catch {
      // Tried again by the caller.
    } finally {
      this.refreshing = false
    }
  }

  /** Writes to the people in your room; it shows when the server passes it on. False when offline. */
  sendChat(text: string): boolean {
    if (this.state.status !== 'online' || this.socket?.readyState !== OPEN) return false
    if (this.state.chatRefusal) this.set({ chatRefusal: null })
    this.send({ type: 'chat', text })
    return true
  }

  /** Asks to start / stop recording your room; everyone in it is told (`recording`). */
  record(on: boolean) {
    this.send({ type: 'record', on })
  }

  /** Shows an emoji next to you to everyone who sees you (you see it when the server passes it on). */
  react(emoji: ReactionEmoji) {
    this.send({ type: 'react', emoji })
  }

  raiseHand(up: boolean) {
    this.send({ type: 'hand', up })
  }

  setIdle(idle: boolean) {
    if (this.wanted.idle === idle) return
    this.wanted.idle = idle
    this.send({ type: 'idle', idle })
  }

  // --- Server messages ----------------------------------------------------------------------------

  private receive(message: ServerMessage) {
    switch (message.type) {
      case 'welcome': {
        this.attempt = 0
        this.set({ status: 'online', you: message.you, version: message.version, media: null, recording: null, reactions: [], players: new Map(message.players.map((player) => [player.id, player])) })
        // Restore choices made before a reconnect.
        if (this.wanted.status !== 'available') this.send({ type: 'status', status: this.wanted.status })
        if (this.wanted.idle) this.send({ type: 'idle', idle: true })
        return
      }
      case 'joined':
        return this.set({ players: new Map(this.state.players).set(message.player.id, message.player) })
      case 'left': {
        const players = new Map(this.state.players)
        players.delete(message.id)
        return this.set({ players })
      }
      case 'moved': {
        // Our own steps are already shown. Only the answer to the LAST step we sent is applied: it always
        // comes (moved or rejected) and holds the true position once everything in flight is settled.
        if (message.id === this.state.you && message.seq !== undefined && message.seq !== this.seq) return
        return this.updatePlayer(message.id, { x: message.x, y: message.y, dir: message.dir, room: message.room })
      }
      case 'rejected': {
        // Put us back where the server says we are (steps still in flight will be answered after this).
        if (this.state.you) this.updatePlayer(this.state.you, { x: message.x, y: message.y, room: this.geometry?.roomAt(message.x, message.y)?.id ?? null })
        return
      }
      case 'presence':
        return this.updatePlayer(message.id, { status: message.status, idle: message.idle })
      case 'media':
        return this.set({ media: message.space })
      case 'spaces': {
        const players = new Map(this.state.players)
        for (const [id, space] of Object.entries(message.players)) {
          const player = players.get(id)
          if (player) players.set(id, { ...player, space })
        }
        return this.set({ players })
      }
      case 'chat': {
        const { type: _type, ...chat } = message
        return this.set({ chat: [...this.state.chat, chat].slice(-KEPT_MESSAGES) })
      }
      case 'chat_refused':
        return this.set({ chatRefusal: message.reason })
      case 'recording':
        return this.set({ recording: message.recording })
      case 'reaction': {
        const reaction = { key: ++this.reactionKey, player: message.id, emoji: message.emoji }
        setTimeout(() => this.set({ reactions: this.state.reactions.filter((item) => item !== reaction) }), REACTION_MS)
        return this.set({ reactions: [...this.state.reactions, reaction] })
      }
      case 'hand':
        return this.updatePlayer(message.id, { hand: message.hand })
      case 'record_refused':
        return this.set({ recordRefusal: { reason: message.reason } })
      case 'access':
        this.set({ access: message.rooms })
        // Our map still shows the room as locked.
        return this.options.onWorldUpdated?.(this.state.version ?? '')
      case 'world_updated':
        this.set({ version: message.version })
        return this.options.onWorldUpdated?.(message.version)
      default:
        return
    }
  }

  // --- Helpers ------------------------------------------------------------------------------------

  private retry() {
    if (this.stopped) return
    const delay = Math.min(this.options.maxBackoffMs ?? 30_000, 1000 * 2 ** this.attempt)
    this.attempt += 1
    this.set({ status: 'reconnecting', players: new Map(), media: null, recording: null, reactions: [] })
    this.retryTimer = setTimeout(() => void this.connect(), delay)
  }

  private send(message: unknown) {
    if (this.socket?.readyState === OPEN) this.socket.send(JSON.stringify(message))
  }

  private updatePlayer(id: string, patch: Partial<Player>) {
    const player = this.state.players.get(id)
    if (!player) return
    this.set({ players: new Map(this.state.players).set(id, { ...player, ...patch }) })
  }

  private set(patch: Partial<WorldState>) {
    this.state = { ...this.state, ...patch }
    this.listeners.forEach((listener) => listener())
  }
}
