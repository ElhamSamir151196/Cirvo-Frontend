import { useEffect, useMemo, useSyncExternalStore } from 'react'
import { isMediaUnavailable, isPassRefused, requestMediaToken } from '../api/officeApi'
import { MediaSession, type MediaState } from '../media/MediaSession'
import type { MediaSpace } from '../types'
import type { WorldConnection } from '../world/WorldConnection'

const empty: MediaState = { status: 'idle', space: null, allowed: null, participants: [], microphone: false, camera: false, screen: false, problem: null, audioBlocked: false }
const noop = () => () => {}

/** Audio / video for the conversation the world server puts you in; follows `space` as you walk. */
export function useMediaSession(connection: WorldConnection | null, space: MediaSpace | null) {
  const session = useMemo(
    () =>
      connection
        ? new MediaSession({
            getToken: requestMediaToken,
            requestPass: () => connection.requestPass(),
            isUnavailable: isMediaUnavailable,
            isPassRefused,
          })
        : null,
    [connection],
  )

  useEffect(() => () => session?.destroy(), [session])
  useEffect(() => session?.setSpace(space), [session, space])

  const state = useSyncExternalStore(session?.subscribe ?? noop, session?.getState ?? (() => empty))
  return { session, media: state }
}
