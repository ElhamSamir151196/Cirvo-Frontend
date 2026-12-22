import { useEffect, useMemo, useSyncExternalStore } from 'react'
import { isMediaUnavailable, isPassRefused, requestMediaToken } from '../api/officeApi'
import { MediaSession, type MediaSessionOptions, type MediaState } from '../media/MediaSession'
import type { MediaSpace } from '../types'
import type { WorldConnection } from '../world/WorldConnection'

const empty: MediaState = { status: 'idle', space: null, allowed: null, participants: [], microphone: false, camera: false, screen: false, problem: null, audioBlocked: false }
/** Members: their account's media tokens and saved choices. */
const memberOptions: Pick<MediaSessionOptions, 'getToken' | 'storage' | 'fullVideo'> = { getToken: requestMediaToken }
/** The same for people who may record: the recording needs everyone's full picture. */
export const recorderOptions: typeof memberOptions = { ...memberOptions, fullVideo: true }
const noop = () => () => {}

/** Audio / video for the conversation the world server puts you in; follows `space` as you walk. Keep `options` stable. */
export function useMediaSession(connection: WorldConnection | null, space: MediaSpace | null, options = memberOptions) {
  const session = useMemo(
    () =>
      connection
        ? new MediaSession({
            ...options,
            requestPass: () => connection.requestPass(),
            isUnavailable: isMediaUnavailable,
            isPassRefused,
          })
        : null,
    [connection, options],
  )

  useEffect(() => () => session?.destroy(), [session])
  useEffect(() => session?.setSpace(space), [session, space])

  const state = useSyncExternalStore(session?.subscribe ?? noop, session?.getState ?? (() => empty))
  return { session, media: state }
}
