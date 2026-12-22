import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { FakeSocket, playerFixture, worldFixture } from '@/test/fixtures/office'
import { Geometry } from './geometry'
import { REACTION_MS, WorldConnection } from './WorldConnection'

const ticket = { ticket: 't-1', expires_at: '2026-12-01T08:01:00Z', url: 'ws://world.test' }

function connect(options: Partial<ConstructorParameters<typeof WorldConnection>[0]> = {}) {
  const connection = new WorldConnection({
    getTicket: vi.fn().mockResolvedValue(ticket),
    createSocket: (url) => new FakeSocket(url),
    ...options,
  })
  connection.setGeometry(new Geometry(worldFixture()))
  return connection
}

async function online(connection: WorldConnection) {
  await connection.connect()
  const socket = FakeSocket.last
  socket.open()
  socket.receive({ type: 'welcome', you: 'u1', version: 'v1', players: [playerFixture(), playerFixture({ id: 'u2', name: 'Omar Haddad', x: 2, y: 3 })] })
  return socket
}

beforeEach(() => {
  FakeSocket.instances = []
})
afterEach(() => vi.useRealTimers())

describe('WorldConnection', () => {
  it('authenticates with the ticket and goes online', async () => {
    const connection = connect()
    expect(connection.getState().status).toBe('connecting')
    const socket = await online(connection)

    expect(socket.url).toBe('ws://world.test')
    expect(socket.sent[0]).toEqual({ type: 'auth', ticket: 't-1' })
    expect(connection.getState()).toMatchObject({ status: 'online', you: 'u1', version: 'v1' })
    expect(connection.me).toMatchObject({ x: 4, y: 3 })

    socket.receive({ type: 'joined', player: playerFixture({ id: 'u3', name: 'Sara Nabil' }) })
    expect(connection.getState().players.size).toBe(3)
    socket.receive({ type: 'left', id: 'u2' })
    expect([...connection.getState().players.keys()]).toEqual(['u1', 'u3'])
  })

  it('sends and collects room messages', async () => {
    const connection = connect()
    expect(connection.sendChat('Too early')).toBe(false)
    const socket = await online(connection)

    expect(connection.sendChat('Hello')).toBe(true)
    expect(socket.sent.at(-1)).toEqual({ type: 'chat', text: 'Hello' })
    const message = { id: 'c1', from: 'u2', name: 'Omar Haddad', room: 'r-studio', text: 'Hi', at: 1 }
    socket.receive({ type: 'chat', ...message })
    expect(connection.getState().chat).toEqual([message])

    socket.receive({ type: 'chat_refused', reason: 'too_fast' })
    expect(connection.getState().chatRefusal).toBe('too_fast')
    connection.sendChat('Again')
    expect(connection.getState().chatRefusal).toBeNull()
  })

  it('shows reactions for a moment and keeps raised hands', async () => {
    const connection = connect()
    const socket = await online(connection)
    vi.useFakeTimers()

    connection.react('🎉')
    expect(socket.sent.at(-1)).toEqual({ type: 'react', emoji: '🎉' })
    socket.receive({ type: 'reaction', id: 'u1', emoji: '🎉' })
    vi.advanceTimersByTime(REACTION_MS - 1000)
    socket.receive({ type: 'reaction', id: 'u2', emoji: '👍' })
    expect(connection.getState().reactions).toMatchObject([{ player: 'u1', emoji: '🎉' }, { player: 'u2', emoji: '👍' }])
    vi.advanceTimersByTime(1000)
    expect(connection.getState().reactions).toMatchObject([{ player: 'u2' }])

    connection.raiseHand(true)
    expect(socket.sent.at(-1)).toEqual({ type: 'hand', up: true })
    socket.receive({ type: 'hand', id: 'u1', hand: 5 })
    expect(connection.me?.hand).toBe(5)
    socket.receive({ type: 'hand', id: 'u1', hand: null })
    expect(connection.me?.hand).toBeNull()
  })

  it('shows own steps at once and follows the server on conflicts', async () => {
    const connection = connect()
    const socket = await online(connection)

    expect(connection.move('left')).toBe(true)
    expect(connection.me).toMatchObject({ x: 3, y: 3, dir: 'left', room: null })
    expect(connection.move('up')).toBe(true)
    expect(connection.me).toMatchObject({ x: 3, y: 2, room: 'r-studio' })
    expect(socket.sent.slice(1)).toEqual([
      { type: 'move', dir: 'left', seq: 1 },
      { type: 'move', dir: 'up', seq: 2 },
    ])

    // The answer to step 1 arrives while step 2 is in flight: ignored.
    socket.receive({ type: 'moved', id: 'u1', x: 3, y: 3, dir: 'left', room: null, seq: 1 })
    expect(connection.me).toMatchObject({ x: 3, y: 2 })
    // Step 2 refused: back to where the server says.
    socket.receive({ type: 'rejected', seq: 2, reason: 'too_fast', x: 3, y: 3 })
    expect(connection.me).toMatchObject({ x: 3, y: 3, room: null })

    // Walls and locked rooms aren't even asked: you just turn.
    expect(connection.move('down')).toBe(false)
    expect(connection.me?.dir).toBe('down')
    connection.move('right')
    connection.move('right')
    expect(connection.move('up')).toBe(false)
    expect(socket.sent.filter((m) => (m as { type: string }).type === 'move')).toHaveLength(4)

    // Others move only when the server says so.
    socket.receive({ type: 'moved', id: 'u2', x: 1, y: 3, dir: 'left', room: null })
    expect(connection.getState().players.get('u2')).toMatchObject({ x: 1, y: 3 })
  })

  it('shares status and idle and restores them after reconnecting', async () => {
    vi.useFakeTimers()
    const connection = connect()
    const socket = await online(connection)

    connection.setStatus('busy')
    connection.setIdle(true)
    connection.setIdle(true)
    expect(socket.sent.slice(1)).toEqual([
      { type: 'status', status: 'busy' },
      { type: 'idle', idle: true },
    ])
    expect(connection.me?.status).toBe('busy')

    socket.receive({ type: 'presence', id: 'u2', status: 'available', idle: true })
    expect(connection.getState().players.get('u2')?.idle).toBe(true)

    // The network drops: reconnect after 1 s with a new ticket.
    socket.drop(1006)
    expect(connection.getState()).toMatchObject({ status: 'reconnecting' })
    expect(connection.getState().players.size).toBe(0)
    await vi.advanceTimersByTimeAsync(1000)
    const again = FakeSocket.last
    expect(again).not.toBe(socket)
    again.open()
    again.receive({ type: 'welcome', you: 'u1', version: 'v1', players: [playerFixture()] })
    expect(again.sent).toEqual([{ type: 'auth', ticket: 't-1' }, { type: 'status', status: 'busy' }, { type: 'idle', idle: true }])
  })

  it('backs off while it cannot connect, and stops when the office is unavailable', async () => {
    vi.useFakeTimers()
    const getTicket = vi.fn().mockRejectedValue(new Error('offline'))
    const connection = connect({ getTicket })
    await connection.connect()
    expect(connection.getState().status).toBe('reconnecting')
    await vi.advanceTimersByTimeAsync(1000)
    await vi.advanceTimersByTimeAsync(2000)
    expect(getTicket).toHaveBeenCalledTimes(3)

    const unavailable = connect({ getTicket: vi.fn().mockRejectedValue(new Error('503')), isUnavailable: () => true })
    await unavailable.connect()
    expect(unavailable.getState().status).toBe('unavailable')
  })

  it('stops on replaced, removed or left, and reloads the map when it changes', async () => {
    const onWorldUpdated = vi.fn()
    const connection = connect({ onWorldUpdated })
    let socket = await online(connection)

    socket.receive({ type: 'world_updated', version: 'v2' })
    expect(onWorldUpdated).toHaveBeenCalledWith('v2')
    expect(connection.getState().version).toBe('v2')

    socket.drop(4002)
    expect(connection.getState().status).toBe('replaced')
    expect(FakeSocket.instances).toHaveLength(1)

    socket = await online(connection)
    socket.drop(4003)
    expect(connection.getState().status).toBe('unavailable')

    socket = await online(connection)
    connection.leave()
    expect(socket.sent.at(-1)).toEqual({ type: 'leave' })
    expect(connection.getState()).toMatchObject({ status: 'left', you: null })
    expect(connection.move('left')).toBe(false)
  })
})
