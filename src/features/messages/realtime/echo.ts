import Echo from 'laravel-echo'
import Pusher from 'pusher-js'
import { env } from '@/config/env'
import { apiClient } from '@/lib/api/client'

/** Realtime is on when the build has a Reverb key; otherwise the messages screens poll. */
export const realtimeEnabled = env.reverb.key !== ''

let instance: Echo<'reverb'> | null = null
let instanceKey = ''

/**
 * One connection per signed-in member and organization. Private channels are authorized through the API
 * client, so the bearer token and X-Organization header go with every auth request.
 */
export function echoFor(token: string, organization: string): Echo<'reverb'> | null {
  if (!realtimeEnabled) return null

  const key = `${token}|${organization}`
  if (instance && instanceKey === key) return instance

  disconnectEcho()
  const secure = env.reverb.scheme === 'https'
  instance = new Echo({
    broadcaster: 'reverb',
    Pusher,
    key: env.reverb.key,
    wsHost: env.reverb.host,
    wsPort: env.reverb.port,
    wssPort: env.reverb.port,
    forceTLS: secure,
    enabledTransports: secure ? ['wss'] : ['ws'],
    authorizer: (channel: { name: string }) => ({
      authorize: (socketId: string, callback: (error: Error | null, data: { auth: string } | null) => void) => {
        apiClient
          .post<{ auth: string }>('/broadcasting/auth', { socket_id: socketId, channel_name: channel.name })
          .then((response) => callback(null, response.data))
          .catch((error: Error) => callback(error, null))
      },
    }),
  })
  instanceKey = key

  return instance
}

export function disconnectEcho() {
  instance?.disconnect()
  instance = null
  instanceKey = ''
}
