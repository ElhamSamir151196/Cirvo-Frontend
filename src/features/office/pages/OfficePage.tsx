import { useCallback, useEffect, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { useSearchParams } from 'react-router'
import { Alert } from '@/components/ui/Alert'
import { Button } from '@/components/ui/Button'
import { Icon } from '@/components/ui/Icon'
import { Select } from '@/components/ui/Select'
import { CreateLinkModal } from '@/features/access-links/components/CreateLinkModal'
import { errorMessage } from '@/features/auth/utils/serverErrors'
import { InviteMembersModal } from '@/features/members/components/InviteMembersModal'
import { useCurrentMembership } from '@/features/organization/hooks/useCurrentMembership'
import { useWorkspaces } from '@/features/rooms/api/roomsApi'
import { useWorld } from '../api/officeApi'
import { OfficeStage } from '../components/OfficeStage'
import { RoomEntryPanel } from '../components/RoomEntryPanel'
import { useIdle } from '../hooks/useIdle'
import { useRoomRecording } from '@/features/recordings/hooks/useRoomRecording'
import { recorderOptions, useMediaSession } from '../hooks/useMediaSession'
import { useMovement } from '../hooks/useMovement'
import { useRoomEntry } from '../hooks/useRoomEntry'
import { useWorldSession } from '../hooks/useWorldSession'
import type { WorldRoom } from '../types'

/** "Virtual office" (design frame "Virtual office"): walk around a workspace and see who is here. */
export function OfficePage() {
  const { t } = useTranslation('office')
  const { can, organization } = useCurrentMembership()
  const [params, setParams] = useSearchParams()
  const workspaces = useWorkspaces()
  const workspace = workspaces.data?.find((item) => item.slug === params.get('workspace')) ?? workspaces.data?.[0]
  const world = useWorld(workspace?.slug)
  const { connection, state, geometry, restart } = useWorldSession(workspace?.slug, world.data)
  const walkTo = useMovement(connection, geometry, state.status === 'online')
  useIdle(connection)
  const { session, media } = useMediaSession(connection, state.media, can('recordings.create') ? recorderOptions : undefined)
  const recorder = useRoomRecording({ connection, state, media, session, world: world.data }, can('recordings.create'))
  const [dialog, setDialog] = useState<'link' | 'members' | null>(null)
  const [resetKey, setResetKey] = useState(0)
  const online = state.status === 'online' && state.you !== null && state.players.has(state.you)
  const target = params.get('room')

  const walkToRoom = useCallback(
    (room: WorldRoom) => {
      // The free tile closest to the middle of the room (the middle may hold a table).
      const cx = room.area.x + (room.area.width - 1) / 2
      const cy = room.area.y + (room.area.height - 1) / 2
      const tiles = Array.from({ length: room.area.width * room.area.height }, (_, i) => ({
        x: room.area.x + (i % room.area.width),
        y: room.area.y + Math.floor(i / room.area.width),
      })).toSorted((a, b) => Math.hypot(a.x - cx, a.y - cy) - Math.hypot(b.x - cx, b.y - cy))
      tiles.some((tile) => walkTo(tile.x, tile.y))
    },
    [walkTo],
  )
  const { entry, open: openEntry } = useRoomEntry({ workspace: workspace?.slug, world: world.data, connection, state, enter: walkToRoom })

  // "Go to room" and links to a room: once inside, walk to it, or ask to enter when it is locked (only once).
  useEffect(() => {
    if (!online || !target || !world.data) return
    const room = world.data.rooms.find((item) => item.slug === target)
    if (room?.can_enter) walkToRoom(room)
    else if (room) openEntry(room.id)
    setParams((current) => {
      const next = new URLSearchParams(current)
      next.delete('room')
      return next
    }, { replace: true })
  }, [online, target, world.data, walkToRoom, openEntry, setParams])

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
            <Button onClick={() => setDialog('link')}>
              <Icon name="users" className="size-4" />
              {t('invite')}
            </Button>
          )}
        </div>
      </div>

      {(workspaces.error || world.error) && <Alert>{errorMessage(workspaces.error ?? world.error, t('loadFailed'))}</Alert>}

      <OfficeStage
        className="h-[calc(100vh-14rem)] min-h-[28rem]"
        world={world.data}
        geometry={geometry}
        connection={connection}
        state={state}
        media={media}
        session={session}
        walkTo={walkTo}
        recorder={recorder}
        onLockedRoom={openEntry}
        overlay={entry && <RoomEntryPanel entry={entry} />}
        resetKey={resetKey}
        onRetry={restart}
        onLeave={() => connection?.leave()}
      />

      {/* Over the office, so inviting someone doesn't take you out of it. */}
      {dialog === 'link' && workspace && (
        <CreateLinkModal
          open
          place={{ workspace: workspace.slug, roomId: (state.you && state.players.get(state.you)?.room) || null }}
          onClose={() => setDialog(null)}
          onInvite={() => setDialog('members')}
        />
      )}
      {organization && <InviteMembersModal open={dialog === 'members'} onClose={() => setDialog(null)} organizationName={organization.name} />}
    </div>
  )
}
