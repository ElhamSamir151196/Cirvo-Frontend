import { beforeEach, describe, expect, it, vi } from 'vitest'
import type { MediaSpace, Player, RoomRecording } from '@/features/office/types'
import { playerFixture } from '@/test/fixtures/office'
import type { Recording } from '../types'
import { RecordingSession, type RecordingSessionOptions, type Surroundings } from './RecordingSession'

const space: MediaSpace = { id: 'room-r-board', kind: 'room', room: 'r-board', pass: 'p' }
const mine: RoomRecording = { room: 'r-board', by: 'u1', name: 'Ali Hassan', since: 1, notice: true }
const players = new Map<string, Player>([
  ['u1', playerFixture({ room: 'r-board' })],
  ['u2', playerFixture({ id: 'u2', room: 'r-board' })],
  ['g1', playerFixture({ id: 'g1', role: 'guest', room: 'r-board' })],
  ['u3', playerFixture({ id: 'u3', room: null })],
])
const tick = () => new Promise((resolve) => setTimeout(resolve, 0))

function setup(overrides: Partial<RecordingSessionOptions> = {}) {
  const log: unknown[] = []
  let handlers: { onPart: (part: Blob) => void; onError: () => void } | null = null
  const session = new RecordingSession({
    organization: 'acme',
    userId: 'u1',
    mimeType: 'video/webm',
    announce: (on) => log.push(['announce', on]),
    register: vi.fn(async () => ({ id: 'rec-1', title: 'Stand-up' }) as Recording),
    createRecorder: (given) => {
      handlers = given
      return { start: async () => void log.push('start'), stop: async () => void log.push('stop') }
    },
    uploads: {
      begin: async (recording) => void log.push(['begin', recording.id, recording.title]),
      append: async (_id, data) => void log.push(['append', data.byteLength]),
      end: async (_id, _seconds, participants) => void log.push(['end', participants]),
    },
    ...overrides,
  })
  let around: Surroundings = { you: 'u1', players, recording: null, refusal: null, space }
  const update = (patch: Partial<Surroundings>) => session.update((around = { ...around, ...patch }))
  update({})
  return { session, log, update, part: (size: number) => handlers!.onPart(new Blob([new Uint8Array(size)])), fail: () => handlers!.onError() }
}

describe('RecordingSession', () => {
  let office: ReturnType<typeof setup>
  beforeEach(() => {
    office = setup()
  })

  const record = async () => {
    office.session.start()
    office.update({ recording: mine })
    office.update({}) // Things move while it is being set up; it still starts once.
    await tick()
  }

  it('tells the room first, then records; stops on request and keeps every part', async () => {
    office.session.start()
    expect(office.log).toEqual([['announce', true]])
    expect(office.session.getState().phase).toBe('starting')

    office.update({ recording: mine })
    office.update({})
    await tick()
    expect(office.session.getState().phase).toBe('recording')
    office.part(10)
    office.part(20)
    office.session.stop()
    await tick()

    expect(office.log).toEqual([
      ['announce', true],
      ['begin', 'rec-1', 'Stand-up'],
      'start',
      ['announce', false],
      'stop',
      ['append', 10],
      ['append', 20],
      // Members who were in the room; guests have no account.
      ['end', ['u1', 'u2']],
    ])
    expect(office.session.getState()).toEqual({ phase: 'idle', problem: null })
  })

  it.each([
    ['the host walks out', { space: null }],
    ['the world server ends it', { recording: null }],
    ['the host changes rooms', { space: { ...space, room: 'r-other' } }],
  ])('stops when %s', async (_name, change) => {
    await record()
    office.update(change)
    await tick()
    expect(office.log).toContain('stop')
    expect(office.session.getState().phase).toBe('idle')
  })

  it('says why it could not start', async () => {
    office.session.start()
    office.update({ refusal: { reason: 'busy' } })
    expect(office.session.getState()).toEqual({ phase: 'idle', problem: 'busy' })

    office.update({ space: null })
    office.session.start()
    expect(office.session.getState().problem).toBe('no_room')

    office = setup({ register: async () => Promise.reject(new Error('refused')) })
    await record()
    expect(office.session.getState()).toEqual({ phase: 'idle', problem: 'failed' })
    // The room is told it isn't recorded after all.
    expect(office.log).toEqual([['announce', true], ['announce', false]])
  })

  it('keeps what it has when the disk is full or the recorder breaks', async () => {
    office = setup({ uploads: { begin: async () => {}, append: async () => Promise.reject(new Error('quota')), end: async () => void office.log.push('end') } })
    await record()
    office.part(10)
    await tick()
    expect(office.session.getState().problem).toBe('storage')
    expect(office.log).toContain('end')

    office = setup()
    await record()
    office.fail()
    await tick()
    expect(office.session.getState()).toEqual({ phase: 'idle', problem: 'failed' })
  })

  it('finishes when the office is closed, also while starting', async () => {
    await record()
    office.session.destroy()
    await tick()
    expect(office.log.at(-1)).toEqual(['end', ['u1', 'u2']])

    office = setup()
    office.session.start()
    office.update({ recording: mine })
    office.session.destroy()
    await tick()
    expect(office.log).not.toContain('start')
  })
})
