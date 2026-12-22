import { useQuery, useQueryClient } from '@tanstack/react-query'
import { useEffect, useMemo } from 'react'
import { useTranslation } from 'react-i18next'
import { Alert } from '@/components/ui/Alert'
import { Badge } from '@/components/ui/Badge'
import { Button } from '@/components/ui/Button'
import { errorMessage } from '@/features/auth/utils/serverErrors'
import { OfficeStage } from '@/features/office/components/OfficeStage'
import { useMediaSession } from '@/features/office/hooks/useMediaSession'
import { useIdle } from '@/features/office/hooks/useIdle'
import { useMovement } from '@/features/office/hooks/useMovement'
import { useWorldConnection, type WorldSource } from '@/features/office/hooks/useWorldConnection'
import { guestKeys, guestOfficeApi, isGuestOfficeUnavailable } from '../api/accessLinksApi'
import { guestMediaStorage } from '../guestDevices'

/** The office for a guest: full screen, their one room, with the microphone and camera as chosen before entering. */
export function GuestOffice({ guestToken, title, canChat, onLeave }: { guestToken: string; title: string; canChat: boolean; onLeave: () => void }) {
  const { t } = useTranslation('links')
  const queryClient = useQueryClient()
  const world = useQuery({ queryKey: guestKeys.world(guestToken), queryFn: () => guestOfficeApi.world(guestToken) })

  const source = useMemo<WorldSource>(
    () => ({
      getTicket: () => guestOfficeApi.ticket(guestToken),
      isUnavailable: isGuestOfficeUnavailable,
      onWorldUpdated: () => void queryClient.invalidateQueries({ queryKey: guestKeys.world(guestToken) }),
    }),
    [guestToken, queryClient],
  )
  const media = useMemo(() => ({ getToken: (pass: string) => guestOfficeApi.mediaToken(guestToken, pass), storage: guestMediaStorage }), [guestToken])

  const { connection, state, geometry, restart } = useWorldConnection(source, world.data)
  const walkTo = useMovement(connection, geometry, state.status === 'online')
  useIdle(connection)
  const { session, media: mediaState } = useMediaSession(connection, state.media, media)

  // Disconnected for good: the guest page asks the API whether the visit is over.
  const stopped = state.status === 'ended' || state.status === 'unavailable'
  useEffect(() => {
    if (stopped) void queryClient.invalidateQueries({ queryKey: guestKeys.session(guestToken) })
  }, [stopped, queryClient, guestToken])

  return (
    <div className="fixed-colors fixed inset-0 z-40 flex flex-col gap-3 bg-night-950 p-3">
      <header className="flex items-center justify-between gap-3 px-1 text-white">
        <h1 className="truncate font-semibold">{title}</h1>
        <Badge tone="warning">{t('guestEntry.guest')}</Badge>
      </header>
      {world.isError && (
        <Alert>
          {errorMessage(world.error, t('guestEntry.officeFailed'))}{' '}
          <Button variant="ghost" className="h-auto px-1" onClick={onLeave}>
            {t('guestEntry.back')}
          </Button>
        </Alert>
      )}
      <OfficeStage
        className="min-h-0 flex-1"
        world={world.data}
        geometry={geometry}
        connection={connection}
        state={state}
        media={mediaState}
        session={session}
        walkTo={walkTo}
        canChat={canChat}
        onRetry={restart}
        onLeave={onLeave}
      />
    </div>
  )
}
