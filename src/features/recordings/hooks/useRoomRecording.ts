import { useEffect, useMemo, useState, useSyncExternalStore } from 'react'
import { useAuthStore } from '@/features/auth/store/authStore'
import type { MediaSession, MediaState } from '@/features/office/media/MediaSession'
import type { WorldModel } from '@/features/office/types'
import type { WorldConnection, WorldState } from '@/features/office/world/WorldConnection'
import { useOrganizationStore } from '@/features/organization/store/organizationStore'
import { recordingsApi } from '../api/recordingsApi'
import { RecordingSession, type RecordingProblem, type RecordingSessionState } from '../recorder/RecordingSession'
import { recordingFormat, RoomRecorder } from '../recorder/RoomRecorder'
import { uploader } from '../uploader'

export interface RoomRecordingControl {
  phase: RecordingSessionState['phase']
  /** Why recording can't start here (null = it can). */
  blocked: 'unsupported' | 'no_room' | 'room_off' | 'busy' | null
  problem: RecordingProblem | null
  toggle: () => void
  dismissProblem: () => void
}

interface Office {
  connection: WorldConnection | null
  state: WorldState
  media: MediaState
  session: MediaSession | null
  world: WorldModel | undefined
}

const idle: RecordingSessionState = { phase: 'idle', problem: null }
const noop = () => () => {}

/** The record button of the office, for people who may record; null for everyone else. */
export function useRoomRecording({ connection, state, media, session, world }: Office, allowed: boolean): RoomRecordingControl | null {
  const userId = useAuthStore((s) => s.user?.id)
  const organization = useOrganizationStore((s) => s.slug)
  const [format] = useState(recordingFormat)

  const recording = useMemo(
    () =>
      allowed && connection && session && userId && organization && format
        ? new RecordingSession({
            organization,
            userId,
            mimeType: format,
            announce: (on) => connection.record(on),
            register: recordingsApi.start,
            createRecorder: (handlers) => new RoomRecorder({ mimeType: format, participants: () => session.getState().participants, ownAudio: () => session.ownAudio(), ...handlers }),
            uploads: uploader,
          })
        : null,
    [allowed, connection, session, userId, organization, format],
  )

  useEffect(() => () => recording?.destroy(), [recording])

  const space = media.status === 'connected' ? media.space : null
  useEffect(() => {
    recording?.update({ you: state.you, players: state.players, recording: state.recording, refusal: state.recordRefusal, space })
  }, [recording, state.you, state.players, state.recording, state.recordRefusal, space])

  const { phase, problem } = useSyncExternalStore(recording?.subscribe ?? noop, recording?.getState ?? (() => idle))
  if (!allowed) return null

  const room = space?.kind === 'room' ? world?.rooms.find((item) => item.id === space.room) : undefined
  const blocked = !format ? 'unsupported' : !room ? 'no_room' : !room.recording ? 'room_off' : state.recording && state.recording.by !== state.you ? 'busy' : null

  return {
    phase,
    problem,
    blocked: phase === 'recording' ? null : blocked,
    toggle: () => (phase === 'recording' ? recording?.stop() : recording?.start()),
    dismissProblem: () => recording?.dismissProblem(),
  }
}
