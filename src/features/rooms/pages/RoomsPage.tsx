import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { useSearchParams } from 'react-router'
import { Alert } from '@/components/ui/Alert'
import { Button } from '@/components/ui/Button'
import { Icon } from '@/components/ui/Icon'
import { Select } from '@/components/ui/Select'
import { Spinner } from '@/components/ui/Spinner'
import { errorMessage } from '@/features/auth/utils/serverErrors'
import { useRooms, useWorkspaces } from '../api/roomsApi'
import { AccessRulesModal } from '../components/AccessRulesModal'
import { NewRoomModal } from '../components/NewRoomModal'
import { RoomCard } from '../components/RoomCard'
import type { Room } from '../types'

/** Rooms screen (admin): the rooms of a workspace as cards, "New room" and "Access rules". */
export function RoomsPage() {
  const { t } = useTranslation('rooms')
  const [params, setParams] = useSearchParams()
  const workspaces = useWorkspaces()
  const workspace = workspaces.data?.find((item) => item.slug === params.get('workspace')) ?? workspaces.data?.[0]
  const rooms = useRooms(workspace?.slug)

  const [newRoomOpen, setNewRoomOpen] = useState(false)
  const [editing, setEditing] = useState<Room | null>(null)

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold">{t('title')}</h1>
          {workspace && <p className="mt-1 text-sm text-slate-500">{t('subtitle', { workspace: workspace.name })}</p>}
        </div>
        <div className="flex gap-2">
          {workspaces.data && workspaces.data.length > 1 && (
            <Select
              aria-label={t('workspace')}
              className="w-48"
              value={workspace?.slug ?? ''}
              onChange={(event) => setParams({ workspace: event.target.value })}
              options={workspaces.data.map((item) => ({ value: item.slug, label: item.name }))}
            />
          )}
          {workspace && (
            <Button onClick={() => setNewRoomOpen(true)}>
              <Icon name="plus" />
              {t('newRoom.open')}
            </Button>
          )}
        </div>
      </div>

      {(workspaces.isPending || rooms.isPending) && !workspaces.isError && (
        <div className="flex justify-center py-16">
          <Spinner className="size-6 text-brand-600" />
        </div>
      )}
      {(workspaces.error ?? rooms.error) && <Alert>{errorMessage(workspaces.error ?? rooms.error, '')}</Alert>}

      {rooms.data && (
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {rooms.data.map((room) => (
            <RoomCard key={room.id} room={room} workspace={workspace?.slug ?? ''} onRules={() => setEditing(room)} />
          ))}
        </div>
      )}

      {workspace && (
        <NewRoomModal workspace={workspace.slug} roomCount={rooms.data?.length ?? 0} open={newRoomOpen} onClose={() => setNewRoomOpen(false)} />
      )}
      {workspace && editing && <AccessRulesModal workspace={workspace.slug} room={editing} onClose={() => setEditing(null)} />}
    </div>
  )
}
