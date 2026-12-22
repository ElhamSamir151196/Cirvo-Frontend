import { describe, expect, it, vi } from 'vitest'
import { ApiError } from '@/lib/api/client'
import type { MediaSpace, MediaToken } from '../types'
import { MediaSession, type RoomLike, type TrackLike } from './MediaSession'

const track = (): TrackLike => ({ attach: (element) => element, detach: (element) => element })

/** A LiveKit room stand-in: records what the session does and lets the test fire room events. */
class FakeRoom implements RoomLike {
  static rooms: FakeRoom[] = []
  listeners = new Map<string, (() => void)[]>()
  connected: { url: string; token: string } | null = null
  disconnected = false
  canPlaybackAudio = true
  enabled = { microphone: false, camera: false, screen_share: false }
  fail: Partial<Record<'microphone' | 'camera' | 'screen_share', string>> = {}
  remoteParticipants = new Map<string, { identity: string; name: string; isSpeaking: boolean; getTrackPublication: (source: string) => { track?: TrackLike; isMuted: boolean } | undefined }>()

  localParticipant = {
    identity: 'u-nour',
    name: 'Nour Khalil',
    isSpeaking: false,
    getTrackPublication: (source: string) => (this.enabled[source as 'camera'] ? { track: track(), isMuted: false } : undefined),
    setMicrophoneEnabled: (on: boolean) => this.change('microphone', on),
    setCameraEnabled: (on: boolean) => this.change('camera', on),
    setScreenShareEnabled: (on: boolean) => this.change('screen_share', on),
  }

  constructor() {
    FakeRoom.rooms.push(this)
  }

  on(event: string, listener: () => void) {
    this.listeners.set(event, [...(this.listeners.get(event) ?? []), listener])
  }

  emit(event: string) {
    this.listeners.get(event)?.forEach((listener) => listener())
  }

  async connect(url: string, token: string) {
    this.connected = { url, token }
  }

  async disconnect() {
    this.disconnected = true
  }

  async startAudio() {
    this.canPlaybackAudio = true
  }

  private async change(source: 'microphone' | 'camera' | 'screen_share', on: boolean) {
    if (this.fail[source]) throw Object.assign(new Error('refused'), { name: this.fail[source] })
    this.enabled[source] = on
  }
}

const space = (id = 'near-1', pass = `pass-${id}`): MediaSpace => ({ id, kind: 'nearby', room: null, pass })
const token = (overrides: Partial<MediaToken> = {}): MediaToken => ({
  url: 'wss://media.test',
  token: 'lk-token',
  room: 'cirvo.o.w.near-1',
  identity: 'u-nour',
  space: 'near-1',
  kind: 'nearby',
  expires_at: '2026-12-19T10:15:00Z',
  allowed: { microphone: true, camera: true, screen_share: false },
  ...overrides,
})

function setup(getToken = vi.fn(async (_pass: string) => token()), saved: Record<string, string> = {}) {
  FakeRoom.rooms = []
  const storage = { getItem: (key: string) => saved[key] ?? null, setItem: (key: string, value: string) => void (saved[key] = value) }
  const requestPass = vi.fn()
  const session = new MediaSession({
    getToken,
    requestPass,
    isUnavailable: (error) => error instanceof ApiError && error.status === 503,
    isPassRefused: (error) => error instanceof ApiError && error.code === 'media_pass_invalid',
    createRoom: async () => new FakeRoom(),
    storage,
  })
  return { session, getToken, requestPass, saved }
}

describe('MediaSession', () => {
  it('joins the conversation the world server gives, and leaves it when you walk away', async () => {
    const { session, getToken } = setup()
    session.setSpace(space())
    await vi.waitFor(() => expect(session.getState().status).toBe('connected'))

    expect(getToken).toHaveBeenCalledWith('pass-near-1')
    const room = FakeRoom.rooms[0]!
    expect(room.connected).toEqual({ url: 'wss://media.test', token: 'lk-token' })
    expect(session.getState().allowed).toEqual({ microphone: true, camera: true, screen_share: false })
    expect(session.getState().participants.map((participant) => participant.identity)).toEqual(['u-nour'])

    // A new pass for the same conversation doesn't reconnect.
    session.setSpace(space('near-1', 'fresh'))
    expect(FakeRoom.rooms).toHaveLength(1)

    session.setSpace(null)
    await vi.waitFor(() => expect(room.disconnected).toBe(true))
    expect(session.getState()).toMatchObject({ status: 'idle', space: null, participants: [] })
  })

  it('moves from one conversation to the next, keeping your microphone choice', async () => {
    const { session, saved } = setup()
    session.setSpace(space())
    await vi.waitFor(() => expect(session.getState().status).toBe('connected'))

    await session.toggleMicrophone()
    expect(FakeRoom.rooms[0]!.enabled.microphone).toBe(true)
    expect(JSON.parse(saved['cirvo.media']!)).toEqual({ microphone: true, camera: false })

    session.setSpace({ id: 'room-r1', kind: 'room', room: 'r1', pass: 'pass-room' })
    await vi.waitFor(() => expect(FakeRoom.rooms).toHaveLength(2))
    await vi.waitFor(() => expect(FakeRoom.rooms[1]!.enabled.microphone).toBe(true))
    expect(FakeRoom.rooms[0]!.disconnected).toBe(true)
    expect(session.getState().participants[0]).toMatchObject({ local: true, microphone: true })
  })

  it('shows the others with their camera, voice and shared screen', async () => {
    const { session } = setup()
    session.setSpace(space())
    await vi.waitFor(() => expect(session.getState().status).toBe('connected'))

    const room = FakeRoom.rooms[0]!
    const camera = track()
    const voice = track()
    room.remoteParticipants.set('u-omar', {
      identity: 'u-omar',
      name: 'Omar Haddad',
      isSpeaking: true,
      getTrackPublication: (source) => ({ camera: { track: camera, isMuted: false }, microphone: { track: voice, isMuted: false }, screen_share: { track: track(), isMuted: false } })[source as 'camera'],
    })
    room.emit('participantConnected')

    const omar = session.getState().participants[1]!
    expect(omar).toMatchObject({ identity: 'u-omar', name: 'Omar Haddad', local: false, speaking: true, microphone: true, camera })
    expect(omar.audio).toEqual([voice])
    expect(omar.screen).not.toBeNull()
  })

  it('asks for a fresh pass once when the pass is refused, and says when media is not configured', async () => {
    const refused = new ApiError(403, { code: 'media_pass_invalid', message: 'expired' })
    const getToken = vi.fn().mockRejectedValueOnce(refused).mockRejectedValueOnce(refused).mockResolvedValue(token())
    const { session, requestPass } = setup(getToken)

    session.setSpace(space())
    await vi.waitFor(() => expect(requestPass).toHaveBeenCalledTimes(1))
    session.setSpace(space('near-1', 'second'))
    await vi.waitFor(() => expect(session.getState().status).toBe('failed'))
    expect(requestPass).toHaveBeenCalledTimes(1)

    const unavailable = setup(vi.fn().mockRejectedValue(new ApiError(503, { code: 'media_unavailable' })))
    unavailable.session.setSpace(space())
    await vi.waitFor(() => expect(unavailable.session.getState().status).toBe('unavailable'))
  })

  it('lets you leave a conversation and join again', async () => {
    const { session, requestPass } = setup()
    session.setSpace(space())
    await vi.waitFor(() => expect(session.getState().status).toBe('connected'))

    session.leaveConversation()
    await vi.waitFor(() => expect(FakeRoom.rooms[0]!.disconnected).toBe(true))
    expect(session.getState().status).toBe('declined')
    // Still standing there: new passes for it don't pull you back in.
    session.setSpace(space('near-1', 'again'))
    expect(FakeRoom.rooms).toHaveLength(1)

    session.rejoin()
    expect(requestPass).toHaveBeenCalled()
    session.setSpace(space('near-1', 'fresh'))
    await vi.waitFor(() => expect(session.getState().status).toBe('connected'))
    expect(FakeRoom.rooms).toHaveLength(2)
  })

  it('explains a blocked camera and keeps it off; respects what the room allows', async () => {
    const { session } = setup(vi.fn(async () => token({ allowed: { microphone: true, camera: false, screen_share: true } })))
    session.setSpace(space())
    await vi.waitFor(() => expect(session.getState().status).toBe('connected'))
    const room = FakeRoom.rooms[0]!

    await session.toggleCamera()
    expect(room.enabled.camera).toBe(false)
    expect(session.getState().camera).toBe(false)

    room.fail.microphone = 'NotAllowedError'
    await session.toggleMicrophone()
    expect(session.getState()).toMatchObject({ microphone: false, problem: 'permission' })

    // Closing the screen picker is not a problem.
    room.fail.screen_share = 'NotAllowedError'
    await session.toggleScreen()
    expect(session.getState()).toMatchObject({ screen: false, problem: null })
    // A browser that can't share at all says so, and so does a phone that refuses without asking.
    room.fail.screen_share = 'DeviceUnsupportedError'
    await session.toggleScreen()
    expect(session.getState()).toMatchObject({ screen: false, problem: 'screenUnsupported' })
    const phone = vi.spyOn(navigator, 'userAgent', 'get').mockReturnValue('Mozilla/5.0 (Linux; Android 13; Mobile)')
    room.fail.screen_share = 'NotAllowedError'
    await session.toggleScreen()
    expect(session.getState().problem).toBe('screenUnsupported')
    phone.mockRestore()

    room.fail.screen_share = undefined
    await session.toggleScreen()
    expect(session.getState().screen).toBe(true)
  })

  it('remembers microphone and camera between visits, and rejoins after the media connection drops', async () => {
    const { session, requestPass } = setup(undefined, { 'cirvo.media': JSON.stringify({ microphone: true, camera: true }) })
    expect(session.getState()).toMatchObject({ microphone: true, camera: true })

    session.setSpace(space())
    await vi.waitFor(() => expect(FakeRoom.rooms[0]?.enabled).toEqual({ microphone: true, camera: true, screen_share: false }))

    FakeRoom.rooms[0]!.emit('disconnected')
    expect(session.getState().status).toBe('connecting')
    expect(requestPass).toHaveBeenCalled()
  })
})
