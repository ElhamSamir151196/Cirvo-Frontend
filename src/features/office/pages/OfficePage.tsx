import { lazy, Suspense, useEffect, useMemo, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Link, useSearchParams } from 'react-router'
import { Alert } from '@/components/ui/Alert'
import { Button } from '@/components/ui/Button'
import { Icon } from '@/components/ui/Icon'
import { Select } from '@/components/ui/Select'
import { Spinner } from '@/components/ui/Spinner'
import { errorMessage } from '@/features/auth/utils/serverErrors'
import { useCurrentMembership } from '@/features/organization/hooks/useCurrentMembership'
import { useWorkspaces } from '@/features/rooms/api/roomsApi'
import { useWorld } from '../api/officeApi'
import { ConnectionNotice } from '../components/ConnectionNotice'
import { ControlBar } from '../components/ControlBar'
import { MediaStage } from '../components/MediaStage'
import { OnlineList } from '../components/OnlineList'
import { useIdle } from '../hooks/useIdle'
import { useMediaSession } from '../hooks/useMediaSession'
import { useMovement } from '../hooks/useMovement'
import { useWorldSession } from '../hooks/useWorldSession'

// PixiJS is large: it is loaded only when someone opens the office.
const OfficeCanvas = lazy(() => import('../components/OfficeCanvas'))

/** "Virtual office" (design frame "Virtual office"): walk around a workspace and see who is here. */
export function OfficePage() {
  const { t } = useTranslation('office')
  const { can } = useCurrentMembership()
  const [params, setParams] = useSearchParams()
  const workspaces = useWorkspaces()
  const workspace = workspaces.data?.find((item) => item.slug === params.get('workspace')) ?? workspaces.data?.[0]
  const world = useWorld(workspace?.slug)
  const { connection, state, geometry, restart } = useWorldSession(workspace?.slug, world.data)
  const walkTo = useMovement(connection, geometry, state.status === 'online')
  useIdle(connection)
  const { session, media } = useMediaSession(connection, state.media)
  const speaking = useMemo(() => new Set(media.participants.filter((participant) => participant.speaking).map((participant) => participant.identity)), [media.participants])
  const [resetKey, setResetKey] = useState(0)
  const online = state.status === 'online' && state.you !== null && state.players.has(state.you)
  const target = params.get('room')

  // "Go to room" from the Rooms page: once inside, walk to the middle of that room (only once).
  useEffect(() => {
    if (!online || !target || !world.data) return
    const room = world.data.rooms.find((item) => item.slug === target)
    if (room) {
      // The free tile closest to the middle of the room (the middle may hold a table).
      const cx = room.area.x + (room.area.width - 1) / 2
      const cy = room.area.y + (room.area.height - 1) / 2
      const tiles = Array.from({ length: room.area.width * room.area.height }, (_, i) => ({
        x: room.area.x + (i % room.area.width),
        y: room.area.y + Math.floor(i / room.area.width),
      })).toSorted((a, b) => Math.hypot(a.x - cx, a.y - cy) - Math.hypot(b.x - cx, b.y - cy))
      tiles.some((tile) => walkTo(tile.x, tile.y))
    }
    setParams((current) => {
      const next = new URLSearchParams(current)
      next.delete('room')
      return next
    }, { replace: true })
  }, [online, target, world.data, walkTo, setParams])

  const players = useMemo(() => [...state.players.values()], [state.players])
  const me = state.you ? state.players.get(state.you) : undefined
  const here = (me?.room && world.data?.rooms.find((room) => room.id === me.room)?.name) || t('hallway')

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold">{t('title')}</h1>
          {workspace && <p className="mt-1 text-sm text-slate-500">{t('subtitle', { name: workspace.name })}</p>}
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {(workspaces.data?.length ?? 0) > 1 && (
            <Select
              aria-label={t('workspace')}
              value={workspace?.slug ?? ''}
              onChange={(event) => setParams({ workspace: event.target.value })}
              options={(workspaces.data ?? []).map((item) => ({ value: item.slug, label: item.name }))}
            />
          )}
          <Button variant="outline" onClick={() => setResetKey((value) => value + 1)}>
            {t('resetView')}
          </Button>
          {can('access_links.manage') && (
            <Link to="/app/access-links" className="inline-flex h-10 items-center gap-2 rounded-lg bg-brand-600 px-4 text-sm font-medium text-white hover:bg-brand-700">
              <Icon name="users" className="size-4" />
              {t('invite')}
            </Link>
          )}
        </div>
      </div>

      {(workspaces.error || world.error) && <Alert>{errorMessage(workspaces.error ?? world.error, t('loadFailed'))}</Alert>}

      <section className="relative h-[calc(100vh-14rem)] min-h-[28rem] overflow-hidden rounded-2xl bg-[#17123a]" aria-label={t('mapLabel')}>
        {world.data && geometry ? (
          <Suspense fallback={<Loading />}>
            <OfficeCanvas
              world={world.data}
              geometry={geometry}
              players={players}
              you={state.you}
              resetKey={resetKey}
              onTileClick={(x, y) => void walkTo(x, y)}
              label={t('canvasLabel', { count: players.length })}
              speaking={speaking}
            />
          </Suspense>
        ) : (
          <Loading />
        )}

        {state.status === 'online' && (
          <>
            <OnlineList players={players} you={state.you} world={world.data} />
            <div className="absolute end-4 top-4 rounded-xl bg-slate-900/80 px-4 py-2 text-white shadow-lg backdrop-blur" data-testid="you-are-in">
              <p className="text-[11px] text-white/60">{t('youAreIn')}</p>
              <p className="text-sm font-semibold">{here}</p>
            </div>
            <MediaStage media={media} session={session} players={players} you={state.you} world={world.data} />
            {media.problem && (
              <div role="alert" className="absolute bottom-20 left-1/2 flex max-w-md -translate-x-1/2 items-start gap-3 rounded-xl bg-amber-50 p-3 text-sm text-amber-900 shadow-lg">
                <p>{t(`media.problem.${media.problem}`)}</p>
                <button type="button" onClick={() => session?.dismissProblem()} className="shrink-0 text-xs font-semibold underline">
                  {t('media.dismiss')}
                </button>
              </div>
            )}
            <ControlBar status={me?.status ?? 'available'} onStatus={(status) => connection?.setStatus(status)} onLeave={() => connection?.leave()} media={media} session={session} />
            <p className="absolute end-4 bottom-4 hidden max-w-56 rounded-xl bg-slate-900/80 p-3 text-xs text-white/80 shadow-lg backdrop-blur xl:block">{t('hint')}</p>
          </>
        )}

        <ConnectionNotice status={state.status} onRetry={restart} />
      </section>
    </div>
  )
}

function Loading() {
  return (
    <div className="flex h-full items-center justify-center">
      <Spinner className="size-6 text-white" />
    </div>
  )
}
