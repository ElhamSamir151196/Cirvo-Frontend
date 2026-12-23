import { act, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { http, HttpResponse } from 'msw'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { env } from '@/config/env'
import { useAuthStore } from '@/features/auth/store/authStore'
import { adminSession, ok } from '@/test/fixtures/members'
import { FakeSocket, playerFixture, worldFixture } from '@/test/fixtures/office'
import { renderWithProviders } from '@/test/render'
import { server } from '@/test/server'
import type { OfficeCanvasProps } from '../components/OfficeCanvas'
import { OfficePage } from './OfficePage'

// No WebRTC in jsdom: a LiveKit room that connects and has nobody else in it.
const livekit = vi.hoisted(() => ({ connects: [] as { url: string; token: string }[] }))
vi.mock('livekit-client', () => ({
  Room: class {
    canPlaybackAudio = true
    remoteParticipants = new Map()
    localParticipant = {
      identity: 'u1',
      name: 'Ali Hassan',
      isSpeaking: false,
      getTrackPublication: () => undefined,
      setMicrophoneEnabled: async () => undefined,
      setCameraEnabled: async () => undefined,
      setScreenShareEnabled: async () => undefined,
    }
    on() {}
    async connect(url: string, token: string) {
      livekit.connects.push({ url, token })
    }
    async disconnect() {}
    async startAudio() {}
  },
  VideoPresets: { h180: { resolution: { width: 320, height: 180 } }, h360: { resolution: { width: 640, height: 360 } } },
}))

// WebGL doesn't exist in jsdom: a stand-in that exposes the props the page passes.
vi.mock('../components/OfficeCanvas', () => ({
  default: (props: OfficeCanvasProps) => (
    <div data-testid="office-canvas" aria-label={props.label}>
      <button type="button" onClick={() => props.onTileClick(2, 2)}>
        click floor
      </button>
      <button type="button" onClick={() => props.onTileClick(6, 1)}>
        click board room
      </button>
    </div>
  ),
}))

const workspace = { id: 'w1', name: 'Mentorship HQ', slug: 'mentorship-hq', description: null, is_default: true, map: null, rooms_count: 2 }
const moves = () => FakeSocket.last.sent.filter((message) => (message as { type: string }).type === 'move')

function api(ticketStatus = 200) {
  server.use(
    http.get(`${env.apiUrl}/workspaces`, () => HttpResponse.json(ok([workspace]))),
    http.get(`${env.apiUrl}/workspaces/mentorship-hq/world`, () => HttpResponse.json(ok(worldFixture()))),
    http.post(`${env.apiUrl}/workspaces/mentorship-hq/world/ticket`, () =>
      ticketStatus === 200
        ? HttpResponse.json(ok({ ticket: 't-1', expires_at: '2026-12-01T08:01:00Z', url: 'ws://world.test' }))
        : HttpResponse.json({ success: false, message: 'The virtual office server is not configured yet.', code: 'world_unavailable' }, { status: ticketStatus }),
    ),
  )
}

async function enterOffice(route = '/app/office') {
  renderWithProviders(<OfficePage />, { route })
  await vi.waitFor(() => expect(FakeSocket.instances.length).toBeGreaterThan(0))
  const socket = FakeSocket.last
  act(() => {
    socket.open()
    socket.receive({ type: 'welcome', you: 'u1', version: 'v1', players: [playerFixture(), playerFixture({ id: 'u2', name: 'Omar Haddad', role: 'mentor', x: 2, y: 1, room: 'r-studio', status: 'busy' })] })
  })
  return socket
}

describe('OfficePage', () => {
  beforeEach(() => {
    FakeSocket.instances = []
    vi.stubGlobal('WebSocket', FakeSocket)
    useAuthStore.getState().signIn(adminSession(['office.enter']))
  })
  afterEach(() => vi.unstubAllGlobals())

  describe('a private room', () => {
    /** The API: who decides, and whether the map already shows the room open. */
    function privateRoom() {
      const calls: string[] = []
      const entry = { status: 'pending', open: false, calls }
      const body = () => ok({ id: 'e1', status: entry.status, room: { id: 'r-board', name: 'Board room', slug: 'board-room' } })
      server.use(
        http.get(`${env.apiUrl}/workspaces/mentorship-hq/world`, () => {
          const world = worldFixture()
          return HttpResponse.json(ok({ ...world, rooms: world.rooms.map((room) => ({ ...room, can_enter: room.can_enter || entry.open })) }))
        }),
        http.post(`${env.apiUrl}/workspaces/mentorship-hq/rooms/board-room/entry-requests`, () => {
          calls.push('ask')
          entry.status = 'pending'
          return HttpResponse.json(body(), { status: 201 })
        }),
        http.get(`${env.apiUrl}/entry-requests/e1`, () => HttpResponse.json(body())),
        http.delete(`${env.apiUrl}/entry-requests/e1`, () => {
          calls.push('cancel')
          return HttpResponse.json(ok(null))
        }),
      )
      return entry
    }

    it('from a link: asks, waits, and walks in once an admin agrees', async () => {
      api()
      const entry = privateRoom()
      const socket = await enterOffice('/app/office?room=board-room')

      await userEvent.click(await screen.findByRole('button', { name: 'Ask to enter' }))
      expect(await screen.findByText('Waiting for an admin to let you in…')).toBeInTheDocument()
      expect(moves()).toEqual([])

      entry.status = 'approved'
      entry.open = true
      await vi.waitFor(() => expect(socket.sent).toContainEqual({ type: 'access', ticket: 't-1' }), { timeout: 5000 })
      expect(moves()).toEqual([])
      act(() => socket.receive({ type: 'access', rooms: ['r-studio', 'r-board'] }))
      await vi.waitFor(() => expect(moves().length).toBeGreaterThan(0))
      expect(screen.queryByRole('region', { name: 'Board room is a private room' })).not.toBeInTheDocument()
      expect(FakeSocket.instances).toHaveLength(1)
      expect(entry.calls).toEqual(['ask'])
    }, 10_000)

    it('from the map: can be cancelled, denied and asked again', async () => {
      api()
      const entry = privateRoom()
      await enterOffice()

      await userEvent.click(await screen.findByRole('button', { name: 'click board room' }))
      await userEvent.click(screen.getByRole('button', { name: 'Ask to enter' }))
      await userEvent.click(await screen.findByRole('button', { name: 'Cancel request' }))
      expect(screen.queryByRole('region', { name: 'Board room is a private room' })).not.toBeInTheDocument()
      await vi.waitFor(() => expect(entry.calls).toEqual(['ask', 'cancel']))

      // Walking into the door asks too.
      await userEvent.keyboard('{d>}{/d}')
      await userEvent.keyboard('{w>}{/w}')
      await userEvent.click(await screen.findByRole('button', { name: 'Ask to enter' }))
      await screen.findByText('Waiting for an admin to let you in…')
      entry.status = 'denied'
      expect(await screen.findByRole('button', { name: 'Ask again' }, { timeout: 5000 })).toBeInTheDocument()
      await userEvent.click(screen.getByRole('button', { name: 'Ask again' }))
      expect(await screen.findByText('Waiting for an admin to let you in…')).toBeInTheDocument()
    }, 15_000)
  })

  it('enters the office, lists who is here and walks with the keyboard', async () => {
    api()
    const socket = await enterOffice()

    expect(socket.url).toBe('ws://world.test')
    expect(socket.sent[0]).toEqual({ type: 'auth', ticket: 't-1' })
    expect(await screen.findByRole('heading', { name: 'Virtual office' })).toBeInTheDocument()
    expect(screen.getByText('Mentorship HQ · walk around and see who is here')).toBeInTheDocument()
    expect(await screen.findByTestId('office-canvas')).toHaveAccessibleName('Office map with 2 people')

    const online = screen.getByTestId('online-list')
    expect(screen.getByText('Online · 2')).toBeInTheDocument()
    expect(within(online).getAllByRole('listitem')[0]).toHaveTextContent('Ali Hassan · you')
    expect(within(online).getByText('Studio A · Busy')).toBeInTheDocument()
    expect(screen.getByTestId('you-are-in')).toHaveTextContent('Hallway')

    await userEvent.keyboard('{ArrowLeft>}{/ArrowLeft}')
    await userEvent.keyboard('{w>}{/w}')
    await vi.waitFor(() => expect(moves()).toEqual([
      { type: 'move', dir: 'left', seq: 1 },
      { type: 'move', dir: 'up', seq: 2 },
    ]))
    expect(screen.getByTestId('you-are-in')).toHaveTextContent('Studio A')

    // Someone leaves.
    act(() => socket.receive({ type: 'left', id: 'u2' }))
    expect(screen.getByText('Online · 1')).toBeInTheDocument()
  })

  it('walks to a clicked tile along the shortest path', async () => {
    api()
    await enterOffice()
    await userEvent.click(await screen.findByRole('button', { name: 'click floor' }))

    await vi.waitFor(() => expect(moves()).toHaveLength(3), { timeout: 2000 })
    expect(screen.getByTestId('you-are-in')).toHaveTextContent('Studio A')
  })

  it('walks to the room chosen with "Go to room"', async () => {
    api()
    await enterOffice('/app/office?workspace=mentorship-hq&room=studio-a')

    // From the spawn (4,3) along the hallway and up into the middle of Studio A.
    await vi.waitFor(() => expect(screen.getByTestId('you-are-in')).toHaveTextContent('Studio A'), { timeout: 2000 })
  })

  it('joins the conversation with whoever is near, and says when audio and video are not set up', async () => {
    api()
    const passes: unknown[] = []
    let configured = true
    server.use(
      http.post(`${env.apiUrl}/media/token`, async ({ request }) => {
        passes.push(await request.json())
        return configured
          ? HttpResponse.json(ok({ url: 'wss://media.test', token: 'lk-1', room: 'cirvo.o.w.near-1', identity: 'u1', space: 'near-1', kind: 'nearby', expires_at: '2026-12-19T10:15:00Z', allowed: { microphone: true, camera: true, screen_share: false } }))
          : HttpResponse.json({ success: false, message: 'Audio and video are not configured yet.', code: 'media_unavailable' }, { status: 503 })
      }),
    )
    const socket = await enterOffice()
    expect(screen.queryByTestId('media-stage')).not.toBeInTheDocument()

    act(() => {
      socket.receive({ type: 'spaces', players: { u1: 'near-1', u2: 'near-1' } })
      socket.receive({ type: 'media', space: { id: 'near-1', kind: 'nearby', room: null, pass: 'pass-1' } })
    })
    expect(await screen.findByText('Talking with Omar Haddad')).toBeInTheDocument()
    await vi.waitFor(() => expect(livekit.connects).toContainEqual({ url: 'wss://media.test', token: 'lk-1' }))
    expect(passes).toEqual([{ pass: 'pass-1' }])
    expect(await screen.findByRole('figure', { name: 'You' })).toBeInTheDocument()

    // Walking away ends it.
    act(() => socket.receive({ type: 'media', space: null }))
    await vi.waitFor(() => expect(screen.queryByTestId('media-stage')).not.toBeInTheDocument())

    configured = false
    act(() => socket.receive({ type: 'media', space: { id: 'room-r-studio', kind: 'room', room: 'r-studio', pass: 'pass-2' } }))
    expect(await screen.findByText('Studio A meeting')).toBeInTheDocument()
    expect(await screen.findByText(/Audio and video aren't set up/)).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Microphone' })).toBeDisabled()
  })

  it('sets busy, leaves and enters again', async () => {
    api()
    const socket = await enterOffice()

    await userEvent.click(await screen.findByRole('button', { name: 'Available' }))
    expect(socket.sent).toContainEqual({ type: 'status', status: 'busy' })
    expect(screen.getByRole('button', { name: 'Busy' })).toHaveAttribute('aria-pressed', 'true')
    // Microphone and camera can be chosen before talking to anyone; sharing a screen needs a conversation.
    expect(screen.getByRole('button', { name: 'Microphone' })).toBeEnabled()
    expect(screen.getByRole('button', { name: 'Share screen' })).toBeDisabled()

    await userEvent.click(screen.getByRole('button', { name: 'Leave' }))
    expect(socket.sent.at(-1)).toEqual({ type: 'leave' })
    expect(await screen.findByText('You left the office')).toBeInTheDocument()
    expect(screen.queryByTestId('online-list')).not.toBeInTheDocument()

    await userEvent.click(screen.getByRole('button', { name: 'Enter again' }))
    await vi.waitFor(() => expect(FakeSocket.instances.length).toBeGreaterThan(1))
    act(() => {
      FakeSocket.last.open()
      FakeSocket.last.receive({ type: 'welcome', you: 'u1', version: 'v1', players: [playerFixture()] })
    })
    expect(await screen.findByText('Online · 1')).toBeInTheDocument()
  })

  it('explains when the office is open elsewhere or unavailable', async () => {
    api()
    const socket = await enterOffice()
    act(() => socket.drop(4002))
    expect(await screen.findByText('You opened the office in another tab or device.')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Use it here' })).toBeInTheDocument()
  })

  it('shows that the office is unavailable when the server is not configured', async () => {
    api(503)
    renderWithProviders(<OfficePage />)
    expect(await screen.findByText("The office isn't available")).toBeInTheDocument()
    expect(FakeSocket.instances).toHaveLength(0)
  })

  it('sends reactions and raises your hand, and shows those of others', async () => {
    api()
    const socket = await enterOffice()

    await userEvent.click(screen.getByRole('button', { name: 'Reactions' }))
    await userEvent.click(screen.getByRole('button', { name: 'Applause' }))
    expect(socket.sent.at(-1)).toEqual({ type: 'react', emoji: '👏' })
    await userEvent.keyboard('{Escape}')
    expect(screen.queryByRole('button', { name: 'Applause' })).not.toBeInTheDocument()

    const hand = screen.getByRole('button', { name: 'Raise hand' })
    await userEvent.click(hand)
    expect(socket.sent.at(-1)).toEqual({ type: 'hand', up: true })
    act(() => socket.receive({ type: 'hand', id: 'u1', hand: 10 }))
    expect(hand).toHaveAttribute('aria-pressed', 'true')
    await userEvent.click(hand)
    expect(socket.sent.at(-1)).toEqual({ type: 'hand', up: false })
    act(() => socket.receive({ type: 'hand', id: 'u1', hand: null }))

    // Whoever raised a hand first is on top, after you.
    act(() => {
      socket.receive({ type: 'joined', player: playerFixture({ id: 'u3', name: 'Zain Adel' }) })
      socket.receive({ type: 'hand', id: 'u2', hand: 30 })
      socket.receive({ type: 'hand', id: 'u3', hand: 20 })
      socket.receive({ type: 'reaction', id: 'u2', emoji: '🎉' })
    })
    const names = within(screen.getByTestId('online-list')).getAllByRole('listitem').map((item) => item.textContent)
    expect(names[1]).toContain('Zain Adel')
    expect(names[2]).toContain('Omar Haddad')
    expect(screen.getAllByRole('img', { name: 'Hand raised' })).toHaveLength(2)
    expect(screen.getByTestId('reactions-log')).toHaveTextContent('Omar Haddad reacted: Celebrate')
  })

  it('creates a guest link for the room you are in without leaving the office', async () => {
    useAuthStore.getState().signIn(adminSession(['office.enter', 'access_links.manage']))
    api()
    let body: Record<string, unknown> = {}
    server.use(
      http.get(`${env.apiUrl}/workspaces/:slug/rooms`, () => HttpResponse.json(ok([{ id: 'r-other', slug: 'other', name: 'Other room', allow_guests: true }, { id: 'r-studio', slug: 'studio-a', name: 'Studio A', allow_guests: true }]))),
      http.post(`${env.apiUrl}/access-links`, async ({ request }) => {
        body = (await request.json()) as Record<string, unknown>
        return HttpResponse.json(ok({ link: { id: 'l1' }, url: 'https://cirvo.test/g/abc' }), { status: 201 })
      }),
    )
    const socket = await enterOffice()
    act(() => socket.receive({ type: 'moved', id: 'u1', x: 1, y: 1, dir: 'up', room: 'r-studio' }))

    await userEvent.click(await screen.findByRole('button', { name: 'Invite' }))
    const dialog = screen.getByRole('dialog', { name: 'Create access link' })
    await vi.waitFor(() => expect(within(dialog).getByLabelText('Room')).toHaveDisplayValue('Studio A'))

    // Arrow keys belong to the dialog now: you don't walk off behind it.
    const steps = moves().length
    within(dialog).getByRole('switch', { name: 'Camera' }).focus()
    await userEvent.keyboard('{ArrowDown}')
    expect(moves()).toHaveLength(steps)

    await userEvent.click(within(dialog).getByRole('button', { name: 'Create link' }))
    expect(await screen.findByDisplayValue('https://cirvo.test/g/abc')).toBeInTheDocument()
    expect(body).toMatchObject({ type: 'guest', room_id: 'r-studio' })
    await userEvent.click(screen.getByRole('button', { name: 'Done' }))
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
    expect(screen.getByTestId('you-are-in')).toBeInTheDocument()
    expect(socket.sent).not.toContainEqual({ type: 'leave' })
  })

  it('tells everyone in the room about a recording, and shows the record button only to people who may', async () => {
    api()
    const socket = await enterOffice()
    expect(screen.queryByRole('button', { name: 'Record this room' })).not.toBeInTheDocument()

    act(() => socket.receive({ type: 'recording', recording: { room: 'r-board', by: 'u2', name: 'Omar Haddad', since: 1, notice: true } }))
    expect(screen.getByTestId('recording-mark')).toHaveTextContent('Omar Haddad is recording')
    const notice = screen.getByText(/Omar Haddad is recording this room/)
    await userEvent.click(screen.getByRole('button', { name: 'OK' }))
    expect(notice).not.toBeInTheDocument()
    expect(screen.getByTestId('recording-mark')).toBeInTheDocument()

    act(() => socket.receive({ type: 'recording', recording: null }))
    expect(screen.queryByTestId('recording-mark')).not.toBeInTheDocument()
  })

  it('explains why this browser or place cannot record', async () => {
    useAuthStore.getState().signIn(adminSession(['office.enter', 'recordings.create']))
    api()
    await enterOffice()
    const button = await screen.findByRole('button', { name: 'Record this room' })
    expect(button).toBeDisabled()
    // No MediaRecorder in this test environment.
    expect(button).toHaveAttribute('title', expect.stringContaining("This browser can't record"))
  })
})
