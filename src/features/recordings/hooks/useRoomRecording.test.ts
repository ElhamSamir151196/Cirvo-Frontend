import { describe, expect, it } from 'vitest'
import type { MediaState } from '@/features/office/media/MediaSession'
import type { Player, WorldModel, WorldRoom } from '@/features/office/types'
import { recordingBlock } from './useRoomRecording'

const recordable = { id: 'r1', type: 'meeting', recording: true } as WorldRoom
const connected = { status: 'connected', space: { id: 'room-r1', kind: 'room', room: 'r1', pass: 'p' } } as MediaState

function block({ room = recordable, standingIn = 'r1' as string | null, media = connected, by = null as string | null } = {}) {
  const players = new Map([['u1', { id: 'u1', room: standingIn } as Player]])
  const recording = by ? { room: 'r1', by, name: 'Omar', since: 1, notice: true } : null
  return recordingBlock({ you: 'u1', players, recording }, media, { rooms: [room] } as WorldModel)
}

describe('recordingBlock', () => {
  it('allows recording in a connected meeting room, also while you record it', () => {
    expect(block()).toBeNull()
    expect(block({ by: 'u1' })).toBeNull()
  })

  it('says exactly what is in the way', () => {
    expect(block({ standingIn: null })).toBe('no_room')
    expect(block({ room: { ...recordable, type: 'open', recording: false } })).toBe('not_meeting')
    expect(block({ room: { ...recordable, recording: false } })).toBe('room_off')
    expect(block({ by: 'u2' })).toBe('busy')
    expect(block({ media: { ...connected, status: 'failed' } })).toBe('no_media')
  })
})
