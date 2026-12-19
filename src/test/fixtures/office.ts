import type { Player, WorldModel } from '@/features/office/types'

/**
 *   0123456789
 * 0 ##########
 * 1 #SSS#BBB.#   S = Studio A (can enter), B = Board room (private, can't enter)
 * 2 #SSS#BBB.#
 * 3 #.......##
 * 4 ##########
 */
export const worldFixture = (overrides: Partial<WorldModel> = {}): WorldModel => ({
  workspace: { id: 'w1', slug: 'mentorship-hq', name: 'Mentorship HQ' },
  version: 'v1',
  width: 10,
  height: 5,
  tile_size: 32,
  source: 'generated',
  collision: ['##########', '#...#....#', '#...#....#', '#.......##', '##########'],
  rooms: [
    { id: 'r-studio', slug: 'studio-a', name: 'Studio A', type: 'open', color: 'purple', is_private: false, capacity: null, area: { x: 1, y: 1, width: 3, height: 2 }, can_enter: true },
    { id: 'r-board', slug: 'board-room', name: 'Board room', type: 'meeting', color: 'blue', is_private: true, capacity: null, area: { x: 5, y: 1, width: 3, height: 2 }, can_enter: false },
  ],
  furniture: [],
  spawn: { x: 4, y: 3 },
  ...overrides,
})

export const playerFixture = (overrides: Partial<Player> = {}): Player => ({
  id: 'u1',
  name: 'Ali Hassan',
  role: 'admin',
  x: 4,
  y: 3,
  dir: 'down',
  room: null,
  status: 'available',
  idle: false,
  space: null,
  ...overrides,
})

/** In-memory WebSocket for tests: records what the client sends and lets the test answer. */
export class FakeSocket {
  static instances: FakeSocket[] = []
  readyState = 0
  sent: unknown[] = []
  onopen: ((event: Event) => void) | null = null
  onmessage: ((event: MessageEvent) => void) | null = null
  onclose: ((event: CloseEvent) => void) | null = null
  url: string

  constructor(url: string) {
    this.url = url
    FakeSocket.instances.push(this)
  }

  open() {
    this.readyState = 1
    this.onopen?.(new Event('open'))
  }

  send(data: string) {
    this.sent.push(JSON.parse(data))
  }

  receive(message: unknown) {
    this.onmessage?.(new MessageEvent('message', { data: JSON.stringify(message) }))
  }

  close(code = 1000, reason = '') {
    if (this.readyState === 3) return
    this.readyState = 3
    this.onclose?.({ code, reason } as CloseEvent)
  }

  /** The server closing the connection. */
  drop(code: number) {
    this.close(code)
  }

  static get last(): FakeSocket {
    return FakeSocket.instances.at(-1)!
  }
}
